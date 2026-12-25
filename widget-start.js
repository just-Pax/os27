// OS 2027 als iPhone-Widget, für die kostenlose App Scriptable.
// Dieser Starter bleibt immer gleich. Er holt die neueste Fassung selbst und merkt sie sich für unterwegs.
const URL_ = '__URL__', KEY = '__KEY__', APP = '__APP__';
const files = FileManager.local(), FILE = files.joinPath(files.documentsDirectory(), 'os27-widget.js'), Run = Object.getPrototypeOf(async () => {}).constructor;
const old = files.fileExists(FILE) ? files.readString(FILE) : '';
let fresh = '';
try { const r = new Request(APP + 'widget.js?' + Date.now()); r.timeoutInterval = 8; const t = await r.loadString(); if (r.response.statusCode == 200 && t.includes('Script.complete()')) fresh = t } catch {}
let done = false;
for (const code of [fresh, old]) {
  if (!code || done) continue;
  try { await new Run('URL_', 'KEY', 'APP', code)(URL_, KEY, APP); done = true; if (code != old) files.writeString(FILE, code) } catch (e) { console.log(String(e)) }
}
if (!done) { const w = new ListWidget(), t = w.addText('Keine Verbindung'); t.font = Font.semiboldRoundedSystemFont(15); Script.setWidget(w); Script.complete() }
