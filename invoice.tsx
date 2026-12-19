import { createPortal } from "react-dom";
import { useState } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { fmt } from "./global.mjs";
import { day } from "./ledger.mjs";
export function Invoice({ s, o, close, prepare }) {
  let [logo, L] = useState(""),
    [msg, M] = useState(""),
    f = (n) => fmt(n, o.currency, s.locale, { fixed: true }),
    client = s.people[o.c] || "Walk-in",
    ref = o.id,
    issued = day(new Date(), s.zone),
    lines = [
      s.name,
      "INVOICE" + (o.amended ? " · AMENDED" : ""),
      "Reference: " + ref,
      "Issued: " + issued,
      "Bill to: " + client,
      "Agreed: " + o.date,
      ...(o.deadline ? ["Due: " + o.deadline] : []),
      ...(o.terms ? ["Terms: " + o.terms] : []),
      "Description · Quantity",
      o.description + " × " + (o.quantity || 1),
      "Total: " + f(o.amount),
      "Confirmed credits: " + f(o.paid),
      "Balance due: " + f(o.due),
      "Payment amounts reflect seller records.",
    ],
    text = lines.join("\n");
  async function pdf() {
    const doc = await PDFDocument.create();
    doc.setTitle(`Invoice ${ref}`);
    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const ink = rgb(0.09, 0.12, 0.21),
      muted = rgb(0.32, 0.36, 0.44),
      blue = rgb(0.17, 0.26, 0.7),
      pale = rgb(0.8, 0.83, 0.9);
    let page = doc.addPage([595, 842]);
    // Use native PDF text where possible. Let the browser shape other scripts
    // rather than substituting question marks for names or localized amounts.
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const supported = new Set(regular.getCharacterSet());
    const native = (value: string) =>
      Array.from(value).every((c) => supported.has(c.codePointAt(0)!));
    function measure(value: string, size: number, font: typeof regular) {
      if (native(value)) return font.widthOfTextAtSize(value, size);
      ctx.font = `${font === bold ? "bold " : ""}${size}px sans-serif`;
      return ctx.measureText(value).width;
    }
    async function put(
      value: string,
      x: number,
      y: number,
      size = 11,
      font = regular,
      color = ink,
      right = false,
    ) {
      const width = measure(value, size, font);
      if (right) x -= width;
      if (native(value)) {
        page.drawText(value, { x, y: 842 - y, size, font, color });
      } else {
        canvas.width = Math.ceil((width + 4) * 3);
        canvas.height = size * 6;
        ctx.scale(3, 3);
        ctx.font = `${font === bold ? "bold " : ""}${size}px sans-serif`;
        ctx.fillStyle = `rgb(${[color.red, color.green, color.blue].map((v) => Math.round(v * 255)).join(",")})`;
        ctx.fillText(value, 2, size * 1.35);
        const image = await doc.embedPng(canvas.toDataURL());
        page.drawImage(image, {
          x: x - 2,
          y: 842 - y - size * 0.65,
          width: canvas.width / 3,
          height: size * 2,
        });
      }
    }
    const rule = (y: number, color = pale, thickness = 1) =>
      page.drawLine({
        start: { x: 46, y: 842 - y },
        end: { x: 549, y: 842 - y },
        color,
        thickness,
      });
    let y = 83;
    async function footer() {
      rule(774);
      await put(
        "Payment amounts reflect seller records.",
        46,
        794,
        9,
        regular,
        muted,
      );
      await put(
        `Page ${doc.getPageCount()}`,
        549,
        794,
        9,
        regular,
        muted,
        true,
      );
    }
    async function room(height: number) {
      if (y + height <= 750) return;
      await footer();
      page = doc.addPage([595, 842]);
      rule(46, blue, 3);
      await put("INVOICE  /  CONTINUED", 46, 70, 10, bold, blue);
      y = 92;
      await put(`Reference: ${String(ref).slice(0, 60)}`, 46, y, 9);
      y += 18;
    }
    async function paragraph(
      value: string,
      x: number,
      width: number,
      size = 11,
      font = regular,
    ) {
      async function flush(chunk: string) {
        await room(0);
        await put(chunk.trimEnd(), x, y, size, font);
        y += size + 6;
      }
      for (const line of value.split(/\r?\n/)) {
        let chunk = "";
        for (const word of line.split(/(\s+)/)) {
          if (chunk && measure(chunk + word, size, font) > width) {
            await flush(chunk);
            chunk = "";
          }
          if (measure(word, size, font) > width) {
            for (const ch of word) {
              if (measure(chunk + ch, size, font) > width) {
                await flush(chunk);
                chunk = "";
              }
              chunk += ch;
            }
          } else chunk += word;
        }
        await flush(chunk);
      }
    }
    rule(46, blue, 3);
    if (logo) {
      const img = await (logo.startsWith("data:image/png")
        ? doc.embedPng(logo)
        : doc.embedJpg(logo));
      const dims = img.scaleToFit(60, 48);
      page.drawImage(img, { x: 46, y: 842 - 61 - dims.height, ...dims });
    }
    await put("INVOICE", 549, 84, 26, bold, blue, true);
    if (o.amended) await put("AMENDED", 549, 103, 10, bold, blue, true);
    await paragraph(s.name, logo ? 118 : 46, logo ? 260 : 332, 19, bold);
    y = Math.max(y + 14, 135);
    await paragraph(`Reference: ${ref}`, 46, 503);
    await room(98);
    y += 18;
    rule(y - 5);
    y += 20;
    await put("BILL TO", 46, y, 9, bold, muted);
    let dateY = y;
    for (const [label, value] of [
      ["Issued", issued],
      ["Agreed", o.date],
      ["Due", o.deadline],
    ])
      if (value) {
        await put(label, 364, dateY, 11, regular, muted);
        await put(value, 549, dateY, 11, bold, ink, true);
        dateY += 19;
      }
    y += 22;
    await paragraph(client, 46, 291, 15, bold);
    y = Math.max(y, dateY) + 31;
    await room(52);
    await put("DESCRIPTION", 46, y, 9, bold, muted);
    await put("QTY", 343, y, 9, bold, muted, true);
    await put("AMOUNT", 549, y, 9, bold, muted, true);
    rule(y + 10, ink);
    y += 32;
    await put(String(o.quantity || 1), 343, y, 11, regular, ink, true);
    await put(f(o.amount), 549, y, 11, bold, ink, true);
    await paragraph(o.description, 46, 234);
    await room(105);
    y += 7;
    rule(y);
    y += 28;
    for (const [label, value] of [
      ["Total", o.amount],
      ["Confirmed credits", o.paid],
    ]) {
      await put(label, 237, y);
      await put(f(value), 549, y, 11, regular, ink, true);
      y += 22;
    }
    rule(y - 6, blue);
    y += 19;
    await put("Balance due", 237, y, 14, bold, blue);
    await put(f(o.due), 549, y, 14, bold, blue, true);
    if (o.terms) {
      await room(74);
      y += 53;
      await put("PAYMENT TERMS", 46, y, 9, bold, muted);
      y += 21;
      await paragraph(o.terms, 46, 503);
    }
    await footer();
    return new File(
      [await doc.save()],
      "Invoice-" + ref.replace(/[^\w-]/g, "") + ".pdf",
      { type: "application/pdf" },
    );
  }
  function download(file) {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function run(fn) {
    try {
      M("");
      await fn();
    } catch (e) {
      M(e.message);
    }
  }
  const sheet = (
    <article className="printInvoice">
      <div className="inv-head">
        {logo && <img src={logo} alt="Business logo" />}
        <b>{s.name}</b>
        <strong>INVOICE{o.amended && <small>AMENDED</small>}</strong>
      </div>
      <div>Reference: {ref}</div>
      <div className="inv-parties">
        <div>
          <small>Bill to</small>
          <b>{client}</b>
        </div>
        <div>
          Issued: {issued}
          <br />
          Agreed: {o.date}
          {o.deadline && (
            <>
              <br />
              Due: {o.deadline}
            </>
          )}
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{o.description}</td>
            <td>{o.quantity || 1}</td>
            <td>{f(o.amount)}</td>
          </tr>
        </tbody>
      </table>
      <div className="inv-totals">
        <div>
          Total <span>{f(o.amount)}</span>
        </div>
        <div>
          Confirmed credits <span>{f(o.paid)}</span>
        </div>
        <div>
          Balance due <span>{f(o.due)}</span>
        </div>
      </div>
      {o.terms && (
        <div>
          <small>Payment terms</small>
          {o.terms}
        </div>
      )}
      <div className="inv-note">Payment amounts reflect seller records.</div>
    </article>
  );
  return (
    <>
      {sheet}
      {/* A modal dialog is a clipped top layer, not a paginated print container. */}
      {typeof document !== 'undefined' && createPortal(<div className="inv-paper">{sheet}</div>, document.body)}
      <label>
        Logo (optional)
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) =>
            run(async () => {
              let file = e.target.files[0];
              if (
                !file ||
                file.size > 500000 ||
                !["image/png", "image/jpeg"].includes(file.type)
              )
                throw Error("Use JPG or PNG up to 500 KB.");
              let image = await createImageBitmap(file);
              if (image.width * image.height > 5000000)
                throw Error("Image too large");
              image.close();
              let r = new FileReader();
              r.onload = () => L(r.result);
              r.readAsDataURL(file);
            })
          }
        />
      </label>
      <button
        className="primary wide"
        onClick={() => run(async () => download(await pdf()))}
      >
        Download PDF
      </button>
      <button onClick={() => window.print()}>Print</button>
      <button
        onClick={() =>
          download(new File([text], "invoice.txt", { type: "text/plain" }))
        }
      >
        Text copy
      </button>
      {navigator.share && (
        <button
          onClick={() =>
            run(async () => {
              let files = [await pdf()];
              await navigator.share(
                navigator.canShare?.({ files }) ? { files } : { text },
              );
            })
          }
        >
          Share
        </button>
      )}
      {o.due > 0 && <button onClick={prepare}>Prepare reminder</button>}
      <p role="alert">{msg}</p>
      <button onClick={close}>Done</button>
      <style>{`
.inv-paper{display:none}
.global .printInvoice,.inv-paper .printInvoice{color:#171e35;background:white;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 Jakarta,Arial,sans-serif;font-variant-numeric:tabular-nums;border-top:3px solid #354cc3;padding:16px 0;margin:0;text-align:left}
.printInvoice .inv-head,.printInvoice .inv-parties,.inv-totals>div{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.printInvoice .inv-head{font-size:1.45em;margin-bottom:12px}
.inv-head img{width:3em;height:2.4em;object-fit:contain}
.inv-head strong{margin-left:auto;text-align:right;color:#354cc3}
.printInvoice small{display:block;color:#51596e;font:700 11px/1.6 Arial,sans-serif;text-transform:uppercase;letter-spacing:.07em}
.printInvoice .inv-parties{margin:18px 0 30px;padding-top:16px;border-top:1px solid #ccd2e3}
.inv-parties>div:last-child{flex:none;text-align:right}
.printInvoice table{display:table;width:100%;border-collapse:collapse;table-layout:fixed;font:inherit;color:inherit}
.printInvoice :is(th,td){text-align:right;padding:8px 0;border-bottom:1px solid #ccd2e3;vertical-align:top}
.printInvoice :is(th,td):first-child{text-align:left;width:46%}
.printInvoice th:nth-child(2){width:12%}
.printInvoice .inv-totals{max-width:23em;margin:16px 0 24px auto;break-inside:avoid}
.inv-totals>div{padding:4px 0}
.inv-totals span{text-align:right}
.inv-totals>div:last-child{border-top:1px solid #354cc3;color:#354cc3;font-size:1.16em;font-weight:700;margin-top:8px;padding-top:10px}
.inv-note{border-top:1px solid #ccd2e3;margin-top:28px;padding-top:12px;font-size:.88em;color:#51596e}
@media print{
 @page{size:A4;margin:16mm}
 html,body:has(.inv-paper){display:block!important;overflow:visible!important;margin:0!important;padding:0!important;height:auto!important;background:white!important}
 body:has(.inv-paper)>:not(.inv-paper),.global dialog[open]{display:none!important}
 .inv-paper{display:block}
 .inv-paper .printInvoice{font-size:11pt}
 .inv-paper .inv-head{font-size:20pt;margin-bottom:24px}
 .inv-paper .inv-parties{margin:30px 0 44px}
 .inv-paper .inv-note{margin-top:60px}
}`}</style>
    </>
  );
}
