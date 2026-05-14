import os
import asyncio
import pandas as pd
import numpy as np
from jinja2 import Environment, FileSystemLoader
from playwright.async_api import async_playwright
from datetime import datetime
from services.narrative_service import NarrativeService
import os

class PDFGenerator:
    """
    Elite Enterprise Reporting Engine (Hardened).
    Uses isolated browser instances per request for mission-critical reliability.
    """
    def __init__(self):
        self.base_dir = os.path.dirname(os.path.dirname(__file__))
        self.template_dir = os.path.join(self.base_dir, 'templates', 'reports')
        self.static_dir = os.path.join(self.base_dir, 'static', 'reports')
        self.env = Environment(loader=FileSystemLoader(self.template_dir))

    async def generate_pdf(self, context, output_path, report_type='executive', projects=None):
        """Generates a premium PDF using isolated async pipeline with detailed logging."""
        start_time = datetime.now()
        print(f"\n[PDF_ENGINE] >>> START GENERATION: {report_type.upper()}")
        print(f"[PDF_ENGINE] Context keys: {list(context.keys())}")
        
        try:
            template_name = 'master_dossier.html'
            # Format CSS path for Playwright
            raw_css_path = os.path.join(self.static_dir, 'report_base.css')
            css_url = 'file:///' + raw_css_path.replace('\\', '/')
            print(f"[PDF_ENGINE] CSS Path: {css_url}")
            
            context['css_path'] = css_url
            if 'projects' not in context or not context['projects']:
                context['projects'] = projects[:25] if projects else []

            # 1. Render HTML via Jinja2
            print("[PDF_ENGINE] Rendering Jinja2 template...")
            template = self.env.get_template(template_name)
            html_out = template.render(context)
            print(f"[PDF_ENGINE] HTML Rendered. Length: {len(html_out)} chars")
            
            # 2. Convert to PDF
            async with async_playwright() as p:
                print("[PDF_ENGINE] Launching Chromium (Isolated)...")
                browser = await p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-setuid-sandbox'])
                page = await browser.new_page()
                
                print("[PDF_ENGINE] Injecting Content...")
                injection_start = datetime.now()
                await page.set_content(html_out, wait_until="domcontentloaded", timeout=15000)
                print(f"[PDF_ENGINE] Content Injected in {(datetime.now() - injection_start).total_seconds():.2f}s")
                
                await page.emulate_media(media="print")
                
                print("[PDF_ENGINE] Generating PDF Buffer...")
                pdf_start = datetime.now()
                await page.pdf(
                    path=output_path, 
                    format="A4", 
                    print_background=True, 
                    margin={"top": "0", "bottom": "0", "left": "0", "right": "0"}
                )
                print(f"[PDF_ENGINE] PDF Physical Write Complete in {(datetime.now() - pdf_start).total_seconds():.2f}s")
                await browser.close()
            
            total_duration = (datetime.now() - start_time).total_seconds()
            print(f"[PDF_ENGINE] <<< SUCCESS: {total_duration:.2f}s | {output_path}")
            return True
            
        except Exception as e:
            print(f"[PDF_ENGINE] !!! CRITICAL FAILURE: {str(e)}")
            import traceback
            traceback.print_exc()
            return False

import random # For the simulated variance
