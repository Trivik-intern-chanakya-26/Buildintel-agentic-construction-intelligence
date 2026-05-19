import os
import asyncio
import pandas as pd
import numpy as np
from jinja2 import Environment, FileSystemLoader
from playwright.sync_api import sync_playwright
from datetime import datetime
from services.narrative_service import NarrativeService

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
        """Generates a premium PDF by offloading Playwright to a separate thread to avoid loop conflicts."""
        return await asyncio.to_thread(self._generate_pdf_thread, context, output_path, report_type, projects)

    def _generate_pdf_thread(self, context, output_path, report_type, projects):
        """Generates a premium PDF using a synchronous Playwright context (run within worker thread)."""
        start_time = datetime.now()
        print(f"\n[PDF_ENGINE] >>> START GENERATION (Sync Thread): {report_type.upper()}")
        
        try:
            template_name = 'master_dossier.html'
            raw_css_path = os.path.join(self.static_dir, 'report_base.css')
            
            with open(raw_css_path, 'r', encoding='utf-8') as f:
                css_content = f.read()
            
            context['css_content'] = css_content
            if 'projects' not in context or not context['projects']:
                context['projects'] = projects[:25] if projects else []

            print("[PDF_ENGINE] Rendering Jinja2 template...")
            template = self.env.get_template(template_name)
            html_out = template.render(context)
            print(f"[PDF_ENGINE] HTML Rendered. Length: {len(html_out)} chars")
            
            with open(output_path.replace(".pdf", ".html"), "w", encoding="utf-8") as f:
                f.write(html_out)
                
            with sync_playwright() as p:
                print("[PDF_ENGINE] Launching Chromium (Sync Context)...")
                browser = p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-setuid-sandbox'])
                page = browser.new_page()
                
                print("[PDF_ENGINE] Injecting Content...")
                injection_start = datetime.now()
                # Wait for network idle to ensure Google Fonts and stylesheets fully resolve
                page.set_content(html_out, wait_until="networkidle", timeout=30000)
                print(f"[PDF_ENGINE] Content Injected in {(datetime.now() - injection_start).total_seconds():.2f}s")
                
                page.emulate_media(media="print")
                
                print("[PDF_ENGINE] Generating PDF Buffer...")
                pdf_start = datetime.now()
                page.pdf(
                    path=output_path, 
                    format="A4", 
                    print_background=True, 
                    margin={"top": "0", "bottom": "0", "left": "0", "right": "0"}
                )
                print(f"[PDF_ENGINE] PDF Physical Write Complete in {(datetime.now() - pdf_start).total_seconds():.2f}s")
                browser.close()
            
            total_duration = (datetime.now() - start_time).total_seconds()
            print(f"[PDF_ENGINE] <<< SUCCESS: {total_duration:.2f}s | {output_path}")
            return True
            
        except Exception as e:
            print(f"[PDF_ENGINE] !!! CRITICAL FAILURE: {str(e)}")
            import traceback
            traceback.print_exc()
            return False

import random # For the simulated variance
