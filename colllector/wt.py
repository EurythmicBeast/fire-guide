from pathlib import Path

import asyncio
import yaml
import pyperclip
from typing import List, Optional
import nodriver as uc
from pydantic import BaseModel
from requests import get as requests_get
import jmespath


JS: Path = Path(__file__).parent / 'js'

with open(JS / 'ready.js', 'r') as f:
    JS_READY_PROMISE = f.read()

with open(JS / 'media-show.js', 'r') as f:
    JS_SHOW_MEDIA = f.read()

class MediaCollection(BaseModel):
    title: str
    start: str
    end: str = ""
    type: str = ""
    url: str
    loop: Optional[int] = 1
    banner: Optional[str] = ""


async def handle_alert(dialog):
    print(dialog)


async def collect_timestamps(page) -> List[MediaCollection] | None:
    # Get page address from user
    page_address = await page.evaluate("prompt('Enter the page address:')")

    if not page_address or not isinstance(page_address, str):
        print('No page address provided')
        return None

    print(f'Page address received: {page_address}')

    # Navigate to the target page
    await page.get(page_address)

    await page.evaluate(JS_READY_PROMISE, await_promise=True)

    # Get audio data
    data_pin = await page.select('[data-jsonurl].jsPinListener')
    data_url = data_pin.attrs.get('data-jsonurl', None) if data_pin else None
    if not data_url:
        await page.evaluate('alert("No data url found")')
        return []

    data_req = requests_get(data_url)
    if not data_req.ok:
        await page.evaluate(f'alert("Failed to get data url: {data_url}")')
        return []

    data = data_req.json()
    title, audio_src, pid_start_items = jmespath.search(
        'files.*.*[*]['
        'title,'
        'file.url,'
        'markers.markers[][mepsParagraphId.to_string(@), startTime]'
        '][][][]',
        data
    )
    paragraphs_data = dict(pid_start_items)

    media_page_address = await page.evaluate(JS_SHOW_MEDIA, await_promise=True, return_by_value=True)
    await page.get(media_page_address, new_tab=True)

    # Get default banner from user
    default_banner: str = await page.evaluate("prompt('Enter the default banner:')")

    # Add initial collection entry if first iteration
    collections: List[MediaCollection] = [
        MediaCollection(
            title=title,
            start='0:00',
            end='',
            type='video',
            url=audio_src,
            banner=default_banner
        ),
    ]
    
    # Get all paragraphs with media markers
    paragraphs = await page.select_all('p.jsHasMediaMarker.qu, h2.jsHasMediaMarker.du-textAlign--center, div.jsHasMediaMarker')
    
    print(f"Found {len(paragraphs)} paragraphs with media markers")
    
    for i, paragraph in enumerate(paragraphs):

        time = paragraphs_data.get(paragraph.attrs.get('data-pid', None), None)
        if not time:
            print(f'Paragraph {i} has no timestamps')
            continue

        # Add paragraph timestamp
        collections[-1].end = time
        collections.append(MediaCollection(
            title=paragraph.text_all,
            start=time,
            end='',
            type='video',
            url=audio_src,
            loop=2,
            banner=default_banner
        ))

        print(f'{i}: {time} - {paragraph.text_all}')

    
    # Convert to YAML and copy to clipboard
    collections_dict = [collection.model_dump() for collection in collections]
    collection_yaml = yaml.dump(collections_dict, default_flow_style=False)
    
    # Copy to clipboard
    try:
        pyperclip.copy(collection_yaml)
        print("YAML copied to clipboard")
    except Exception as e:
        print(f"Failed to copy to clipboard: {e}")
    
    print('Collected timestamps:')
    print(collection_yaml)

    await page.evaluate('alert("Copied to clipboard")')
    return collections


async def main():
    browser = await uc.start()
    page = await browser.get('about:blank')
    while True:
        collections = await collect_timestamps(page)
        if collections is None:
            break

    browser.stop()


if __name__ == "__main__":
    asyncio.run(main())
