/* What Kaigo brings, and what people here do with it. */

/** What people run, and roughly what it burns: litres an hour at a normal load, or kilos a day.
 *  Petrol and diesel: calculators.ng generator table. Gas: fahmanenergy.com for two hours of cooking. */
export const FUELS = {
  PETROL_PMS: {
    name: "Petrol",
    picture: "/img/can-orange.webp",
    usually: 25,
    presets: [10, 25, 50, 100],
    question: "Which gen?",
    each: "hour",
    runs: [
      { id: "small", name: "I better pass my neighbour", size: "1 kVA", burns: 0.4 },
      { id: "home", name: "Home gen", size: "3.5 kVA", burns: 1, usual: true },
      { id: "big", name: "Big gen", size: "5 kVA", burns: 1.5 },
    ],
  },
  DIESEL_AGO: {
    name: "Diesel",
    picture: "/img/can-green.webp",
    usually: 50,
    presets: [10, 25, 50, 100],
    question: "Which gen?",
    each: "hour",
    runs: [
      { id: "house", name: "House gen", size: "5 kVA", burns: 1.1, usual: true },
      { id: "compound", name: "Compound gen", size: "10 kVA", burns: 2 },
    ],
  },
  GAS_LPG: {
    name: "Cooking gas",
    picture: null, // drawn in drawings.js, because the brand kit has no cylinder
    usually: 12.5,
    presets: [3, 5, 12.5, 25],
    question: "Who are you cooking for?",
    each: "day",
    runs: [
      { id: "few", name: "Small kitchen", size: "light meals", burns: 0.13 },
      { id: "family", name: "Family kitchen", size: "every day", burns: 0.35, usual: true },
      { id: "full", name: "Full house", size: "plenty frying", burns: 0.6 },
    ],
  },
};

const number = (value) => value.toLocaleString("en-NG");

/** What the fuel turns into, because nobody wants litres. */
export function light(fuel, quantity, runs) {
  const { each, runs: choices } = FUELS[fuel];
  const gen = choices.find(({ id }) => id === runs) ?? choices.find(({ usual }) => usual);
  const count = Math.floor(quantity / gen.burns);
  return { gen, each, count, words: `${number(count)} ${each}${count === 1 ? "" : "s"} of ${each === "hour" ? "light" : "cooking"}` };
}

export const STATUS = {
  PENDING: "Waiting for payment",
  PAID: "Finding a driver",
  ACCEPTED: "Driver found",
  IN_PROGRESS: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  UNDELIVERED: "Not delivered",
};

export const amount = (quantity, unit) => `${number(quantity)} ${unit}`;
export const ofFuel = ({ quantity, unit, fuel_type }) => `${amount(quantity, unit)} of ${FUELS[fuel_type].name.toLowerCase()}`;
/** "a litre" reads better than "per L" */
export const aUnit = (unit) => (unit === "kg" ? "a kilo" : "a litre");
export const units = (unit) => (unit === "kg" ? "Kilos" : "Litres");

export function naira(kobo) {
  const digits = kobo % 100 === 0 ? 0 : 2;
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}

const WHEN = new Intl.DateTimeFormat("en-NG", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const when = (iso) => WHEN.format(new Date(iso));
export const deliverBy = ({ scheduled_time }) => (scheduled_time ? when(scheduled_time) : "As soon as possible");
/** For a line in a list, which only mentions a time when somebody chose one. */
export const dueAt = ({ scheduled_time }) => (scheduled_time ? `, for ${when(scheduled_time)}` : "");
