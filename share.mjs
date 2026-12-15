let incoming = null;
export function takeShare() {
  const data = incoming;
  incoming = null;
  return data;
}
export async function collect() {
  if (!location.hash.startsWith("#shared-")) return;
  let take = location.hash.slice(8);
  history.replaceState(null, "", "/#my");
  let worker = navigator.serviceWorker?.controller;
  if (worker && take.length === 36)
    incoming = await new Promise((r) => {
      let c = new MessageChannel(),
        timer = setTimeout(() => r(null), 3000);
      c.port1.onmessage = (e) => {
        clearTimeout(timer);
        r(e.data);
      };
      worker.postMessage({ take }, [c.port2]);
    });
  if (!incoming)
    alert("Share expired or unsupported. Add the file directly in Catch up.");
  else if (
    !confirm(
      "Open this share in the local guest workspace? Nothing will be saved until you review it.",
    )
  ) {
    incoming = null;
    history.replaceState(null, "", "/");
  }
}
