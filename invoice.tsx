import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { fmt } from "./global.mjs";
import { day } from "./ledger.mjs";
export function Invoice({ s, o, close }) {
  let [logo, L] = useState(""),
    [msg, M] = useState(""),
    f = (n) => fmt(n, o.currency, s.locale),
    client = s.people[o.c] || "Walk-in",
    ref = o.id,
    lines = [
      s.name,
      "INVOICE" + (o.amended ? " · AMENDED" : ""),
      "Reference: " + ref,
      "Issued: " + day(new Date(), s.zone),
      "Bill to: " + client,
      "Agreed: " + o.date,
      ...(o.deadline ? ["Due: " + o.deadline] : []),
      ...(o.terms ? ["Terms: " + o.terms] : []),
      "Description · Quantity",
      o.description + " × " + (o.kind === "Sale" ? o.quantity : 1),
      "Total: " + f(o.amount),
      "Confirmed credits: " + f(o.paid),
      "Balance due: " + f(o.due),
      "Payment amounts reflect seller records.",
    ],
    text = lines.join("\n");
  async function pdf() {
    let canvas = document.createElement("canvas");
    canvas.width = 1240;
    canvas.height = 1754;
    let ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1240, 1754);
    ctx.fillStyle = "#354cc3";
    ctx.fillRect(0, 0, 1240, 30);
    if (logo) {
      let image = new Image();
      image.src = logo;
      await image.decode();
      ctx.drawImage(image, 970, 70, 145, 145);
    }
    let y = 136;
    for (let [i, line] of lines.entries()) {
      ctx.fillStyle =
        i < 2 || line.startsWith("Balance") ? "#354cc3" : "#161924";
      ctx.font =
        i < 2
          ? "bold 52px sans-serif"
          : line.startsWith("Balance")
            ? "bold 44px sans-serif"
            : "34px sans-serif";
      let part = "";
      for (let ch of line) {
        if (ctx.measureText(part + ch).width > (i < 2 ? 820 : 1040)) {
          ctx.fillText(part, 90, y);
          y += 58;
          part = "";
        }
        part += ch;
      }
      ctx.fillText(part, 90, y);
      y += i === 1 ? 132 : 86;
      if (y > 1790) throw Error("Text exceeds one page. Use the text export.");
    }
    let doc = await PDFDocument.create(),
      p = doc.addPage([595, 842]),
      img = await doc.embedPng(canvas.toDataURL());
    p.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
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
  return (
    <>
      <article className="printInvoice">
        {logo && <img src={logo} width="72" alt="Business logo" />}
        {lines.map((l, i) =>
          i < 2 ? <h2 key={i}>{l}</h2> : <p key={i}>{l}</p>,
        )}
      </article>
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
      {o.due > 0 && (
        <button
          onClick={() =>
            run(async () => {
              await navigator.clipboard.writeText(
                `Hello ${client}, the balance for ${o.description} is ${f(o.due)}. Reference: ${ref}.`,
              );
              M("Reminder copied, not sent.");
            })
          }
        >
          Copy reminder
        </button>
      )}
      <p role="alert">{msg}</p>
      <button onClick={close}>Done</button>
      <style>{`@media print{body *{visibility:hidden}.printInvoice,.printInvoice *{visibility:visible}.global dialog[open]{position:absolute;inset:0;max-height:none;overflow:visible;margin:0;width:100%;max-width:none;box-shadow:none}.printInvoice{position:absolute;inset:0}.global dialog::backdrop{background:white}}`}</style>
    </>
  );
}