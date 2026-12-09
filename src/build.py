#!/usr/bin/env python3
"""Gera os arquivos estáticos da raiz a partir do template + site-config.json."""
import json, re, urllib.parse, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cfg = json.loads((root / "site-config.json").read_text(encoding="utf-8"))
html = (root / "src" / "index.template.html").read_text(encoding="utf-8")

def wa(key):
    msg = urllib.parse.quote(cfg["messages"][key], safe="")
    return f"https://wa.me/{cfg['whatsappNumber']}?text={msg}"

html = re.sub(r"\{\{wa:(\w+)\}\}", lambda m: wa(m.group(1)), html)
rep = {"{{ig}}": cfg["social"]["instagram"], "{{yt}}": cfg["social"]["youtube"], "{{tt}}": cfg["social"]["tiktok"],
       "{{ytid}}": cfg["social"]["youtubeVideoId"], "{{wadisp}}": cfg["whatsappDisplay"], "{{email}}": cfg["email"]}
for k, v in rep.items():
    html = html.replace(k, v)
assert "{{" not in html, re.findall(r"\{\{[^}]+\}\}", html)
(root / "index.html").write_text(html, encoding="utf-8")

base = cfg["siteUrl"].rstrip("/") + "/"
(root / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {base}sitemap.xml\n", encoding="utf-8")
(root / "sitemap.xml").write_text(
    f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>{base}</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>\n</urlset>\n', encoding="utf-8")
print("ok: index.html, robots.txt e sitemap.xml")
