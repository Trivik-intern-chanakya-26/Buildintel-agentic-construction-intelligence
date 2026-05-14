import asyncio
import sys
from playwright.async_api import async_playwright

async def test_playwright():
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        await page.set_content("<h1>Hello World</h1>")
        pdf = await page.pdf()
        print(f"PDF generated: {len(pdf)} bytes")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(test_playwright())
