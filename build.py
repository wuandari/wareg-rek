import pathlib

r = pathlib.Path(__file__).parent
css = (r / 'src/style.css').read_text(encoding='utf-8')
lg = (r / 'src/logic.js').read_text(encoding='utf-8')
ui = (r / 'src/ui.js').read_text(encoding='utf-8')

assert '</script' not in (lg + ui).lower()

head = '''<title>Wareg Rek</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Wareg Rek: platform berbagi surplus makanan di Surabaya, supaya sisa yang masih layak sampai ke yang membutuhkan.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<style>
''' + css + '</style>\n'

body = '''<div id="app"><noscript>Aktifkan JavaScript untuk memakai Wareg Rek.</noscript></div>
<div id="modal"></div><div class="toasts" id="toasts" aria-live="polite"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>
''' + lg + '</script>\n<script>\n' + ui + '</script>\n'

(r / 'wareg-rek.html').write_text('<!doctype html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + head + '</head>\n<body>\n' + body + '</body>\n</html>\n', encoding='utf-8')
(r / 'artifact.html').write_text(head + body, encoding='utf-8')