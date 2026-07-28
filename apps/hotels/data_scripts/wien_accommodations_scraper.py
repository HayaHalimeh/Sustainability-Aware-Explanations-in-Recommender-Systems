"""
Wien.info Accommodations Scraper
==================================
Workflow
--------
1. Uses Playwright to load the listing page once and intercept the
   background JSON API call → gets all ~398 listings in one shot.
2. For every listing, visits its own wien.info detail page using
   plain requests + BeautifulSoup (pages are static HTML, no JS needed).
3. Extracts per hotel:
     • All metadata (name, category, stars, rooms, beds, address, …)
     • Facilities  → exactly as labeled on the page under "Facilities"
     • Sustainability Certification → label(s) shown after
       "Sustainability certification:" (only present for eco hotels)
     • Distance to city centre → from the API float, formatted as
       "X.X km to city centre"
     • Images → full-resolution images from the S3 asset store
       (probes indices 0-9 per hotel to find all available photos)
4. Saves: accommodations.json  +  accommodations.csv
5. Optionally downloads every image to ./images/<hotel-slug>/

Install
-------
    pip install playwright requests beautifulsoup4 lxml
    playwright install chromium

Run
---
    python wien_accommodations_scraper.py
    python wien_accommodations_scraper.py --visible
    python wien_accommodations_scraper.py --visible --download-images
"""

import json
import csv
import re
import time
import urllib.request
import urllib.error
from pathlib import Path
from typing import Optional

import requests
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright, Page, Response

# ── Config ───────────────────────────────────────────────────────────────────
BASE_URL     = "https://www.wien.info"
LISTING_URL  = (
    "https://www.wien.info/en/travel-info/"
    "hotels-accomodations/list-of-accommodations#/"
)
OUTPUT_JSON  = Path("accommodations.json")
OUTPUT_CSV   = Path("accommodations.csv")
IMAGES_DIR   = Path("images")

# Requests session with browser-like headers (reused for all detail pages)
SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
})


# ─────────────────────────────────────────────────────────────────────────────
# Step 1 — intercept the listing API with Playwright
# ─────────────────────────────────────────────────────────────────────────────

def fetch_api_listings(page: Page) -> list[dict]:
    """
    Load the accommodations list page and capture the background JSON
    call that populates the widget.  Returns the raw list of API records.
    """
    captured: list[dict] = []

    def on_response(response: Response):
        if "json" not in response.headers.get("content-type", ""):
            return
        if any(s in response.url for s in
               ("google", "analytics", "fonts", "hotjar", "sentry")):
            return
        try:
            body = response.json()
        except Exception:
            return

        rows = None
        if isinstance(body, list) and len(body) > 5:
            rows = body
        elif isinstance(body, dict):
            for key in ("items", "results", "data", "pois", "accommodations",
                        "records", "locations", "features"):
                val = body.get(key)
                if isinstance(val, list) and len(val) > 5:
                    rows = val
                    break

        if rows and len(rows) > len(captured):
            print(f"  ✓ API intercepted: {response.url}  ({len(rows)} records)")
            captured.clear()
            captured.extend(rows)

    page.on("response", on_response)
    page.goto(LISTING_URL, wait_until="networkidle", timeout=40_000)
    page.wait_for_timeout(6_000)
    page.remove_listener("response", on_response)
    return captured


# ─────────────────────────────────────────────────────────────────────────────
# Step 2 — scrape each hotel's detail page (static HTML, no JS needed)
# ─────────────────────────────────────────────────────────────────────────────

def scrape_detail_page(url: str) -> dict:
    """
    Fetch and parse a single hotel detail page from wien.info.
    Returns a dict with: facilities, sustainability_certification,
    images (list of full-res URLs).
    Distance to city centre comes from the API, not the page.
    """
    result: dict = {}

    try:
        resp = SESSION.get(url, timeout=20)
        resp.raise_for_status()
    except Exception as e:
        print(f"    ⚠  Could not load {url}: {e}")
        return result

    soup = BeautifulSoup(resp.text, "lxml")

    # ── Facilities ────────────────────────────────────────────────────────────
    # Structure: <h2>Facilities</h2> followed immediately by <ul><li>…</ul>
    facilities: list[str] = []
    fac_heading = soup.find(
        lambda tag: tag.name in ("h2", "h3", "h4")
        and "facilities" in tag.get_text(strip=True).lower()
    )
    if fac_heading:
        fac_ul = fac_heading.find_next_sibling("ul")
        if fac_ul:
            facilities = [li.get_text(strip=True)
                          for li in fac_ul.find_all("li")
                          if li.get_text(strip=True)]
    if facilities:
        result["facilities"] = facilities

    # ── Sustainability Certification ──────────────────────────────────────────
    # Structure: <a href="…">Sustainability certification:</a>
    #            followed by <ul><li>EU Ecolabel</li></ul>
    sustainability: list[str] = []
    sus_link = soup.find(
        "a",
        string=lambda s: s and "sustainability certification" in s.lower()
    )
    if sus_link:
        # The <ul> may be a sibling of the <a> or of the <a>'s parent
        parent = sus_link.parent
        sus_ul = (sus_link.find_next_sibling("ul") or
                  parent.find_next_sibling("ul"))
        if sus_ul:
            sustainability = [li.get_text(strip=True)
                              for li in sus_ul.find_all("li")
                              if li.get_text(strip=True)]

    if sustainability:
        result["sustainability_certification"] = sustainability

    # ── Images ────────────────────────────────────────────────────────────────
    # The main hotel image on the page uses the S3 asset store.
    # URL pattern (full-res):
    #   https://wtvassets.s3.eu-central-1.amazonaws.com/locations/{id}/{n}/{id}.jpeg
    # URL pattern (thumbnail from API):
    #   …/{id}_w561.jpeg
    # We collect all S3 asset image URLs from <img> tags, then probe for
    # additional photo indices (0-9) by constructing the full-res URL.

    image_urls: list[str] = []

    for img in soup.find_all("img"):
        src = img.get("src") or img.get("data-src") or ""
        if "wtvassets.s3" not in src:
            continue
        # Upgrade to full-resolution: strip any _wNNN suffix before the extension
        full_res = re.sub(r"_w\d+(\.\w+)$", r"\1", src)
        # Remove query string for deduplication, keep it for actual download
        base = full_res.split("?")[0]
        if base not in [u.split("?")[0] for u in image_urls]:
            image_urls.append(full_res)

    # Probe for additional photos (index 1 … 9) if we have at least one
    if image_urls:
        first = image_urls[0]
        # Extract location id and current index from URL
        m = re.search(
            r"wtvassets\.s3[^/]*/locations/([^/]+)/(\d+)/([^?]+)",
            first
        )
        if m:
            loc_id, cur_idx, filename = m.group(1), int(m.group(2)), m.group(3)
            base_domain = re.match(r"(https://wtvassets\.s3[^/]+)", first).group(1)
            for idx in range(0, 10):
                if idx == cur_idx:
                    continue
                probe_url = (
                    f"{base_domain}/locations/{loc_id}/{idx}/{filename}"
                )
                try:
                    r = SESSION.head(probe_url, timeout=8, allow_redirects=True)
                    if r.status_code == 200:
                        if probe_url.split("?")[0] not in \
                                [u.split("?")[0] for u in image_urls]:
                            image_urls.append(probe_url)
                except Exception:
                    pass

    if image_urls:
        result["images"]      = image_urls
        result["image_count"] = len(image_urls)

    return result


# ─────────────────────────────────────────────────────────────────────────────
# Step 3 — combine API record + scraped page into a clean record
# ─────────────────────────────────────────────────────────────────────────────

def build_record(api_row: dict, page_data: dict) -> dict:
    """Merge API data with scraped detail page into one clean dict."""

    # Distance: API gives a float, format it nicely
    dist_raw = api_row.get("distanceFromCentre")
    distance = f"{dist_raw:.2f} km to city centre" if dist_raw is not None else ""

    # External website(s)
    web_urls = [
        e.get("targetUrl", "")
        for e in (api_row.get("webUrls") or [])
        if e.get("targetUrl")
    ]

    record = {
        # ── Core identity ──
        "id":            api_row.get("id", ""),
        "name":          api_row.get("title", ""),
        "category":      api_row.get("category", ""),
        "stars":         api_row.get("rating", ""),
        "room_count":    api_row.get("roomCount", ""),
        "bed_count":     api_row.get("bedCount", ""),
        # ── Contact & location ──
        "address":       api_row.get("address", ""),
        "phone":         api_row.get("phone") or api_row.get("phone1", ""),
        "email":         api_row.get("email") or api_row.get("mail1", ""),
        "websites":      web_urls,
        "lat":           api_row.get("lat", ""),
        "lng":           api_row.get("long", ""),
        "distance_to_city_centre": distance,
        # ── Booking ──
        "booking_url":   api_row.get("bookingUrl", ""),
        # ── Scraped from detail page ──
        "facilities":    page_data.get("facilities", []),
        "sustainability_certification": page_data.get(
            "sustainability_certification", []
        ),
        # ── Images ──
        "images":        page_data.get("images", []),
        "image_count":   page_data.get("image_count", 0),
        # ── Meta ──
        "detail_url":    BASE_URL + api_row.get("url", ""),
        "tags":          api_row.get("tags", []),
    }

    # Fallback: if the page scrape found no image, use the API thumbnail
    if not record["images"] and api_row.get("assetUrl"):
        record["images"]      = [api_row["assetUrl"]]
        record["image_count"] = 1

    return record


# ─────────────────────────────────────────────────────────────────────────────
# Step 4 — optional image download
# ─────────────────────────────────────────────────────────────────────────────

def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:60]


def download_images(data: list[dict], folder: Path = IMAGES_DIR):
    """
    Download all images for every record.
    Saved as: ./images/<hotel-slug>/001.jpg  002.jpg  …
    Skips files that already exist (safe to resume).
    """
    folder.mkdir(parents=True, exist_ok=True)
    total_saved = 0

    for record in data:
        images = record.get("images", [])
        if not images:
            continue
        dest_dir = folder / slugify(record.get("name", "unknown"))
        dest_dir.mkdir(parents=True, exist_ok=True)

        for idx, url in enumerate(images, 1):
            ext  = Path(url.split("?")[0]).suffix or ".jpg"
            dest = dest_dir / f"{idx:03d}{ext}"
            if dest.exists():
                continue
            try:
                req = urllib.request.Request(
                    url, headers={"User-Agent": "Mozilla/5.0"}
                )
                with urllib.request.urlopen(req, timeout=20) as r:
                    dest.write_bytes(r.read())
                total_saved += 1
            except Exception as e:
                print(f"    ⚠  {url}: {e}")

    print(f"  Downloaded {total_saved} new images → {folder}/")


# ─────────────────────────────────────────────────────────────────────────────
# Helpers — save
# ─────────────────────────────────────────────────────────────────────────────

def save_json(data: list[dict], path: Path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"  Saved {len(data)} records → {path}")


def save_csv(data: list[dict], path: Path):
    if not data:
        return
    flat = []
    for row in data:
        r = dict(row)
        r["facilities"]                  = " | ".join(r.get("facilities") or [])
        r["sustainability_certification"]= " | ".join(
            r.get("sustainability_certification") or []
        )
        r["websites"]  = " | ".join(r.get("websites") or [])
        r["images"]    = " | ".join(r.get("images") or [])
        r["tags"]      = ", ".join(str(t) for t in (r.get("tags") or []))
        flat.append(r)
    fieldnames = list(flat[0].keys())
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(flat)
    print(f"  Saved {len(data)} records → {path}")


# ─────────────────────────────────────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────────────────────────────────────

def scrape(headless: bool = True, download_imgs: bool = False) -> list[dict]:
    print("Wien.info Accommodation Scraper")
    print("=" * 45)

    # ── 1. Get all listings via API interception ──────────────────────────────
    print("\n→ Step 1: Intercepting listing API …")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=headless)
        context = browser.new_context(
            viewport={"width": 1400, "height": 900},
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/122.0.0.0 Safari/537.36"
            ),
            locale="en-US",
        )
        page = context.new_page()
        api_listings = fetch_api_listings(page)
        browser.close()

    if not api_listings:
        print("  ✗ No API data found. Check LISTING_URL or network access.")
        return []

    print(f"  Total listings found: {len(api_listings)}")

    # ── 2. Scrape each detail page ────────────────────────────────────────────
    print("\n→ Step 2: Scraping detail pages …")
    all_records: list[dict] = []

    for i, api_row in enumerate(api_listings, 1):
        name        = api_row.get("title", f"item-{i}")
        detail_path = api_row.get("url", "")
        detail_url  = BASE_URL + detail_path if detail_path else ""

        if not detail_url:
            print(f"  [{i}/{len(api_listings)}] ⚠  No URL for '{name}' — skipping detail")
            all_records.append(build_record(api_row, {}))
            continue

        print(f"  [{i}/{len(api_listings)}] {name}")
        page_data = scrape_detail_page(detail_url)

        # Flag in output if this hotel has a sustainability certification
        if page_data.get("sustainability_certification"):
            certs = " | ".join(page_data["sustainability_certification"])
            print(f"            ♻  Sustainability: {certs}")

        record = build_record(api_row, page_data)
        all_records.append(record)

        time.sleep(0.4)   # polite delay

    # ── 3. Save ───────────────────────────────────────────────────────────────
    print(f"\n✓ Scraped {len(all_records)} accommodations.")
    save_json(all_records, OUTPUT_JSON)
    save_csv(all_records,  OUTPUT_CSV)

    # ── 4. Summary stats ──────────────────────────────────────────────────────
    with_certs = sum(1 for r in all_records if r.get("sustainability_certification"))
    with_imgs  = sum(1 for r in all_records if r.get("images"))
    print(f"  Hotels with sustainability certification : {with_certs}")
    print(f"  Hotels with images                       : {with_imgs}")

    # ── 5. Download images (optional) ────────────────────────────────────────
    if download_imgs:
        print("\n→ Step 3: Downloading images …")
        download_images(all_records)

    return all_records


# ─────────────────────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description=(
            "Scrape all ~398 wien.info accommodations: facilities, "
            "sustainability certifications, distance to city centre, and images."
        )
    )
    parser.add_argument(
        "--visible",
        action="store_true",
        help="Show the browser window while intercepting the listing API.",
    )
    parser.add_argument(
        "--download-images",
        action="store_true",
        help="Download all images to ./images/<hotel-name>/",
    )
    args = parser.parse_args()

    scrape(headless=not args.visible, download_imgs=args.download_images)
