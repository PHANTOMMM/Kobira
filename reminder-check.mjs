import { fmt, view } from "./global.mjs";
import { reminder } from "./inbox.mjs";

export function personalReminder(book, id, tone) {
  const body = reminder(book, id, tone);
  const sender = book.name?.trim();
  return sender ? `${body}\n— ${sender}` : body;
}

export function checkReminder({ book, fresh, id, text, phone, tone, channel, personal = false }, approve, refresh) {
  if (!fresh) throw Error("Cannot check this balance.");
  if (fresh.key !== book.key) throw Error("Records changed. Reopen the order.");
  const compose = personal ? personalReminder : reminder;
  const current = compose(fresh, id, tone);
  const job = view(fresh).jobs.find(j => j.id === id);
  const name = fresh.people[job.c];
  const previous = view(book).jobs.find(j => j.id === id);
  if (!previous || previous.c !== job.c || book.people[previous.c] !== name)
    throw Error("Records changed. Recipient changed. Reopen the order and verify the contact.");
  if (fresh.rev !== book.rev && refresh) {
    refresh(current);
    return null;
  }
  if (fresh.rev !== book.rev || current !== compose(book, id, tone))
    throw Error("Records changed. Reopen the order and review the new balance.");
  const balance = fmt(job.due, job.currency, fresh.locale);
  const number = (phone || '').replaceAll(' ', '');
  if (channel === 'wa' && !/^\+[1-9]\d{7,14}$/.test(number)) throw Error("Enter an international WhatsApp number with + and country code.");
  // An extra amount can contradict the balance even if the original is intact.
  const edited = text !== current;
  if (edited && !approve(`Current balance for ${name}: ${balance}\nConfirm the edited message states the correct amount.\n\n${text}`)) return null;
  if (channel !== "wa") return text;

  if (!approve(`Confirm WhatsApp number ${number} for ${name}. Current balance: ${balance}`)) return null;
  return `https://wa.me/${number.slice(1)}?text=${encodeURIComponent(text)}`;
}