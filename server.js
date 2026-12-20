const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.AERO_DATA_FILE || path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const flights = [
  { id:"AR101", airline:"Aero Royal", number:"AR 101", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"08:30", arrive:"11:15", duration:"3h 45m", stops:"Non-stop", aircraft:"Boeing 787", fare:284, seats:18, status:"On Time" },
  { id:"AR204", airline:"Aero Royal", number:"AR 204", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"12:10", arrive:"15:45", duration:"4h 05m", stops:"Non-stop", aircraft:"Airbus A350", fare:342, seats:9, status:"On Time" },
  { id:"SK412", airline:"Skyline", number:"SK 412", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"17:40", arrive:"21:55", duration:"4h 45m", stops:"1 stop", aircraft:"Boeing 737", fare:219, seats:24, status:"Delayed" },
  { id:"AR520", airline:"Aero Royal", number:"AR 520", from:"DXB", to:"SIN", fromCity:"Dubai", toCity:"Singapore", depart:"09:20", arrive:"20:35", duration:"7h 15m", stops:"Non-stop", aircraft:"Airbus A350", fare:396, seats:16, status:"On Time" },
  { id:"SK631", airline:"Skyline", number:"SK 631", from:"DXB", to:"SIN", fromCity:"Dubai", toCity:"Singapore", depart:"21:10", arrive:"08:25", duration:"7h 15m", stops:"Non-stop", aircraft:"Boeing 787", fare:358, seats:12, status:"On Time" },
  { id:"AR305", airline:"Aero Royal", number:"AR 305", from:"BOM", to:"LHR", fromCity:"Mumbai", toCity:"London", depart:"02:15", arrive:"09:10", duration:"9h 25m", stops:"Non-stop", aircraft:"Boeing 777", fare:612, seats:14, status:"On Time" },
  { id:"JE720", airline:"Jet East", number:"JE 720", from:"SIN", to:"NRT", fromCity:"Singapore", toCity:"Tokyo", depart:"09:05", arrive:"16:30", duration:"6h 25m", stops:"Non-stop", aircraft:"Airbus A350", fare:438, seats:21, status:"On Time" }
];

function readData() {
  if (!fs.existsSync(DATA_FILE)) return { bookings: [] };
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function pnr() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({length:6}, () => chars[Math.floor(Math.random()*chars.length)]).join("");
}

app.get("/api/flights", (req, res) => {
  const { from, to, date } = req.query;
  let result = flights;
  if (from) result = result.filter(f => f.from.toLowerCase() === String(from).toLowerCase());
  if (to) result = result.filter(f => f.to.toLowerCase() === String(to).toLowerCase());
  res.json({ flights: result, date: date || new Date().toISOString().slice(0, 10) });
});

app.post("/api/flights/search", (req, res) => {
  const { segments } = req.body;
  if (!Array.isArray(segments) || segments.length < 2 || segments.length > 5) {
    return res.status(400).json({ error: "Provide between 2 and 5 flight segments" });
  }
  const results = [];
  for (const segment of segments) {
    const from = String(segment?.from || "").trim().toUpperCase();
    const to = String(segment?.to || "").trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || from === to) {
      return res.status(400).json({ error: "Each segment needs different, valid 3-letter airport codes" });
    }
    results.push({
      from,
      to,
      date: segment.date || null,
      flights: flights.filter(flight => flight.from === from && flight.to === to)
    });
  }
  res.json({ segments: results });
});

app.post("/api/bookings", (req, res) => {
  const { flightId, flightIds, passengers, seats, cabin, contact, payment } = req.body;
  const requestedFlightIds = Array.isArray(flightIds) && flightIds.length ? flightIds : [flightId];
  const selectedFlights = requestedFlightIds.map(id => flights.find(flight => flight.id === id));
  if (selectedFlights.some(flight => !flight)) return res.status(404).json({ error: "One or more flights were not found" });
  if (!passengers?.length) return res.status(400).json({ error: "Passenger details are required" });
  const cabinMultiplier = cabin === "Business" ? 2.4 : cabin === "Premium" ? 1.55 : 1;
  const fareTotal = selectedFlights.reduce((sum, flight) => sum + flight.fare, 0) * passengers.length;
  const taxes = Math.round(fareTotal * 0.14);
  const total = Math.round(fareTotal * cabinMultiplier + taxes);
  const booking = {
    pnr: pnr(),
    status: "Confirmed",
    createdAt: new Date().toISOString(),
    flight: selectedFlights[0],
    flights: selectedFlights,
    passengers,
    seats: seats || [],
    cabin: cabin || "Economy",
    contact,
    payment: { method: payment?.method || "Card", lastFour: payment?.lastFour || "4242", status: "Paid" },
    subtotal: Math.round(fareTotal * cabinMultiplier),
    taxes,
    total
  };
  const data = readData();
  data.bookings.push(booking);
  writeData(data);
  res.status(201).json({ booking });
});

app.get("/api/bookings/:pnr", (req, res) => {
  const data = readData();
  const booking = data.bookings.find(b => b.pnr.toUpperCase() === String(req.params.pnr).toUpperCase());
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  res.json({ booking });
});

app.post("/api/bookings/:pnr/cancel", (req, res) => {
  const data = readData();
  const booking = data.bookings.find(b => b.pnr.toUpperCase() === String(req.params.pnr).toUpperCase());
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  if (booking.status === "Cancelled") return res.status(400).json({ error: "Booking is already cancelled" });
  booking.status = "Cancelled";
  booking.cancelledAt = new Date().toISOString();
  booking.refund = Math.round(booking.total * 0.8);
  writeData(data);
  res.json({ booking });
});

app.get("/api/stats", (req, res) => {
  const data = readData();
  const confirmed = data.bookings.filter(b => b.status !== "Cancelled");
  res.json({
    bookings: data.bookings.length,
    revenue: confirmed.reduce((sum, b) => sum + b.total, 0),
    passengers: confirmed.reduce((sum, b) => sum + b.passengers.length, 0),
    activeFlights: flights.length
  });
});

app.listen(PORT, () => {
  console.log(`Aero Reservation running at http://localhost:${PORT}`);
});
