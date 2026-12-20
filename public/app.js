const $ = (s) => document.querySelector(s);
const demoFlights = [
  {id:"AR101",airline:"Aero Royal",number:"AR 101",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"08:30",arrive:"11:15",duration:"3h 45m",fare:284},
  {id:"AR204",airline:"Aero Royal",number:"AR 204",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"12:10",arrive:"15:45",duration:"4h 05m",fare:342},
  {id:"SK412",airline:"Skyline",number:"SK 412",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"17:40",arrive:"21:55",duration:"4h 45m",fare:219},
  {id:"AR305",airline:"Aero Royal",number:"AR 305",from:"BOM",to:"LHR",fromCity:"Mumbai",toCity:"London",depart:"02:15",arrive:"09:10",duration:"9h 25m",fare:612},
  {id:"JE720",airline:"Jet East",number:"JE 720",from:"SIN",to:"NRT",fromCity:"Singapore",toCity:"Tokyo",depart:"09:05",arrive:"16:30",duration:"6h 25m",fare:438}
];
const localBookings = () => JSON.parse(localStorage.getItem("aeroBookings")||"[]");
const saveLocalBookings = (bookings) => localStorage.setItem("aeroBookings",JSON.stringify(bookings));
const today = new Date();
$("#departDate").value = today.toISOString().slice(0,10);
$("#returnDate").value = new Date(today.getTime()+7*86400000).toISOString().slice(0,10);

document.querySelectorAll(".trip").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".trip").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  $(".return-date").classList.toggle("hidden", btn.dataset.trip === "one");
}));

$("#swapBtn").addEventListener("click", () => {
  const a=$("#fromInput"), b=$("#toInput");
  [a.value,b.value]=[b.value,a.value];
});

$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const from=$("#fromInput").value.trim().toUpperCase();
  const to=$("#toInput").value.trim().toUpperCase();
  try {
    const res=await fetch(`/api/flights?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${$("#departDate").value}`);
    if(!res.ok) throw new Error("No API");
    const data=await res.json();
    renderFlights(data.flights, from, to);
  } catch {
    renderFlights(demoFlights.filter(f=>f.from===from&&f.to===to), from, to);
  }
});

function renderFlights(flights, from, to){
  $("#resultsSection").classList.remove("hidden");
  $("#routeTitle").textContent=`${from} to ${to}`;
  $("#flightResults").innerHTML=flights.length ? flights.map(f=>`
    <article class="flight-card">
      <div class="airline"><span class="airline-logo">${f.airline.slice(0,1)}</span><div><strong>${f.airline}</strong><small>${f.number}</small></div></div>
      <div class="flight-route"><div class="flight-time">${f.depart}<small>${f.from}</small></div><div class="route-track"></div><div class="flight-time">${f.arrive}<small>${f.to}</small></div></div>
      <div class="flight-meta"><div class="fare">$${f.fare}<small>from · ${f.duration}</small></div></div>
      <button class="select-flight" data-id="${f.id}">Select</button>
    </article>`).join("") : `<div class="booking-result"><strong>No direct flights found.</strong><p>Try DEL to DXB or BOM to LHR.</p></div>`;
  document.querySelectorAll(".select-flight").forEach(b=>b.addEventListener("click",()=>openBooking(flights.find(f=>f.id===b.dataset.id))));
  $("#resultsSection").scrollIntoView({behavior:"smooth"});
}

let selectedFlight=null, currentStep=1, selectedSeats=[];
function openBooking(flight){
  selectedFlight=flight; selectedSeats=[]; currentStep=1;
  $("#bookingModal").classList.remove("hidden");
  renderPassenger();
}
function renderPassenger(){
  $(".stepper").innerHTML=`<span class="active">1 Passenger</span><span>2 Seats</span><span>3 Payment</span>`;
  $("#bookingContent").innerHTML=`<div class="booking-layout"><div><h2>Passenger details</h2><div class="passenger-form" style="margin-top:16px"><input id="firstName" placeholder="First name" required><input id="lastName" placeholder="Last name" required><input id="email" type="email" class="full" placeholder="Email address" required><input id="phone" class="full" placeholder="Phone number" required></div></div><div class="summary">${summaryHtml()}</div></div><button class="continue-btn" id="toSeats" style="width:220px;float:right;margin-top:18px">Choose seats →</button>`;
  $("#toSeats").onclick=()=>{if(!$("#firstName").value||!$("#lastName").value||!$("#email").value||!$("#phone").value){alert("Please complete passenger details.");return}renderSeats()};
}
function summaryHtml(){
  if(!selectedFlight)return "";
  return `<h3>Flight summary</h3><strong>${selectedFlight.number}</strong><p>${selectedFlight.fromCity} → ${selectedFlight.toCity}</p><div class="summary-row"><span>${selectedFlight.depart} · ${selectedFlight.arrive}</span></div><div class="summary-row"><span>Base fare</span><strong>$${selectedFlight.fare}</strong></div><div class="summary-row total"><span>Total</span><strong>$${Math.round(selectedFlight.fare*1.14)}</strong></div>`;
}
function renderSeats(){
  currentStep=2;
  $(".stepper").innerHTML=`<span>1 Passenger</span><span class="active">2 Seats</span><span>3 Payment</span>`;
  const occupied=new Set(["A1","B3","C2","D5","E4","F6"]);
  let rows="";
  for(let r=1;r<=6;r++){for(const c of ["A","B","C","D","E","F"]){const id=c+r;rows+=occupied.has(id)?`<button class="seat occupied" disabled>${id}</button>`:`<button class="seat" data-seat="${id}">${id}</button>`}}
  $("#bookingContent").innerHTML=`<div class="booking-layout"><div><h2>Select your seat</h2><p>Choose one preferred seat.</p><div class="seat-grid">${rows}</div></div><div class="summary">${summaryHtml()}</div></div><button class="continue-btn" id="toPayment" style="width:220px;float:right;margin-top:18px">Continue to payment →</button>`;
  document.querySelectorAll(".seat:not(.occupied)").forEach(seat=>seat.onclick=()=>{document.querySelectorAll(".seat").forEach(s=>s.classList.remove("selected"));seat.classList.add("selected");selectedSeats=[seat.dataset.seat]});
  $("#toPayment").onclick=()=>renderPayment();
}
function renderPayment(){
  currentStep=3;
  $(".stepper").innerHTML=`<span>1 Passenger</span><span>2 Seats</span><span class="active">3 Payment</span>`;
  $("#bookingContent").innerHTML=`<div class="booking-layout"><div><h2>Secure payment</h2><div class="payment-form" style="margin-top:16px"><input class="full" id="cardName" placeholder="Name on card"><input class="full" id="cardNumber" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242"><input id="expiry" placeholder="MM/YY"><input id="cvc" maxlength="4" placeholder="CVC"></div></div><div class="summary">${summaryHtml()}</div></div><button class="continue-btn" id="payBtn" style="width:220px;float:right;margin-top:18px">Pay & confirm →</button>`;
  $("#payBtn").onclick=bookFlight;
}
async function bookFlight(){
  if(!$("#cardName").value||!$("#cardNumber").value||!$("#expiry").value||!$("#cvc").value){alert("Complete the demo payment details.");return}
  const body={flightId:selectedFlight.id,passengers:[{title:"Mr",firstName:$("#firstName").value,lastName:$("#lastName").value}],seats:selectedSeats,cabin:"Economy",contact:{email:$("#email").value,phone:$("#phone").value},payment:{method:"Card",lastFour:$("#cardNumber").value.slice(-4)}};
  let b;
  try {
    const res=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await res.json();
    if(!res.ok){alert(data.error);return}
    b=data.booking;
  } catch {
    const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const pnr=Array.from({length:6},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
    b={pnr,status:"Confirmed",flight:selectedFlight,passengers:body.passengers,seats:selectedSeats,cabin:"Economy",contact:body.contact,total:Math.round(selectedFlight.fare*1.14),refund:0};
    const bookings=localBookings(); bookings.push(b); saveLocalBookings(bookings);
  }
  $("#bookingContent").innerHTML=`<div style="text-align:center;padding:30px 10px"><div style="font-size:44px;color:#2e7862">✓</div><p class="eyebrow dark">Booking confirmed</p><h1 style="font-size:34px">${b.pnr}</h1><p>${b.flight.fromCity} to ${b.flight.toCity} · ${b.flight.depart}</p><div class="summary" style="max-width:420px;margin:24px auto;text-align:left"><div class="summary-row"><span>Passenger</span><strong>${b.passengers[0].firstName} ${b.passengers[0].lastName}</strong></div><div class="summary-row"><span>Seat</span><strong>${b.seats[0]||"Unassigned"}</strong></div><div class="summary-row total"><span>Paid</span><strong>$${b.total}</strong></div></div><button class="continue-btn" id="doneBtn" style="width:220px">Done</button></div>`;
  $(".stepper").innerHTML=`<span>1 Passenger</span><span>2 Seats</span><span class="active">3 Confirmed</span>`;
  $("#doneBtn").onclick=()=>$("#bookingModal").classList.add("hidden");
}
$(".modal-close").addEventListener("click",()=>$("#bookingModal").classList.add("hidden"));

$("#manageModal .modal-close").onclick=()=>$("#manageModal").classList.add("hidden");
$("[data-open-manage]").onclick=()=>$("#manageModal").classList.remove("hidden");
$("#pnrForm").addEventListener("submit",async(e)=>{
  e.preventDefault();
  const pnr=$("#pnrInput").value.trim();
  let b;
  try {
    const res=await fetch(`/api/bookings/${encodeURIComponent(pnr)}`);
    const data=await res.json();
    if(!res.ok) throw new Error(data.error);
    b=data.booking;
  } catch {
    b=localBookings().find(item=>item.pnr===pnr.toUpperCase());
  }
  if(!b){$("#pnrResult").innerHTML=`<div class="booking-result">Booking not found</div>`;return}
  $("#pnrResult").innerHTML=`<div class="booking-result"><div style="display:flex;justify-content:space-between"><strong>${b.pnr}</strong><span>${b.status}</span></div><p>${b.flight.number} · ${b.flight.fromCity} → ${b.flight.toCity}</p><p>${b.flight.depart} · ${b.seats.join(", ")||"Unassigned"} · $${b.total}</p>${b.status==="Confirmed"?`<button class="cancel-btn" id="cancelBtn">Cancel booking</button>`:""}</div>`;
  const cancel=$("#cancelBtn");
  if(cancel)cancel.onclick=async()=>{
    if(!confirm("Cancel this booking?"))return;
    try {
      const c=await fetch(`/api/bookings/${pnr}/cancel`,{method:"POST"});
      const cd=await c.json();
      if(c.ok){alert(`Booking cancelled. Refund: $${cd.booking.refund}`);$("#pnrForm").dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}
    } catch {
      const bookings=localBookings();
      const item=bookings.find(x=>x.pnr===pnr.toUpperCase());
      if(item){item.status="Cancelled";item.refund=Math.round(item.total*.8);saveLocalBookings(bookings);alert(`Booking cancelled. Refund: $${item.refund}`);$("#pnrForm").dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}
    }
  };
});
