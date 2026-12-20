const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const flights = [
  { id:"AR101", airline:"Aero Royal", number:"AR 101", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"08:30", arrive:"11:15", duration:"3h 45m", stops:"Non-stop", aircraft:"Boeing 787", fare:284, seats:18, status:"On Time" },
  { id:"AR204", airline:"Aero Royal", number:"AR 204", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"12:10", arrive:"15:45", duration:"4h 05m", stops:"Non-stop", aircraft:"Airbus A350", fare:342, seats:9, status:"On Time" },
  { id:"SK412", airline:"Skyline", number:"SK 412", from:"DEL", to:"DXB", fromCity:"New Delhi", toCity:"Dubai", depart:"17:40", arrive:"21:55", duration:"4h 45m", stops:"1 stop", aircraft:"Boeing 737", fare:219, seats:24, status:"Delayed" },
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

app.post("/api/bookings", (req, res) => {
  const { flightId, passengers, seats, cabin, contact, payment } = req.body;
  const flight = flights.find(f => f.id === flightId);
  if (!flight) return res.status(404).json({ error: "Flight not found" });
  if (!passengers?.length) return res.status(400).json({ error: "Passenger details are required" });
  const cabinMultiplier = cabin === "Business" ? 2.4 : cabin === "Premium" ? 1.55 : 1;
  const taxes = Math.round(flight.fare * passengers.length * 0.14);
  const total = Math.round(flight.fare * passengers.length * cabinMultiplier + taxes);
  const booking = {
    pnr: pnr(),
    status: "Confirmed",
    createdAt: new Date().toISOString(),
    flight,
    passengers,
    seats: seats || [],
    cabin: cabin || "Economy",
    contact,
    payment: { method: payment?.method || "Card", lastFour: payment?.lastFour || "4242", status: "Paid" },
    subtotal: Math.round(flight.fare * passengers.length * cabinMultiplier),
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
