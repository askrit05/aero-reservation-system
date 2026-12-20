const $ = (s) => document.querySelector(s);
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
  const res=await fetch(`/api/flights?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${$("#departDate").value}`);
  const data=await res.json();
  renderFlights(data.flights, from, to);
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
  const res=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok){alert(data.error);return}
  const b=data.booking;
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
  const res=await fetch(`/api/bookings/${encodeURIComponent(pnr)}`);
  const data=await res.json();
  if(!res.ok){$("#pnrResult").innerHTML=`<div class="booking-result">${data.error}</div>`;return}
  const b=data.booking;
  $("#pnrResult").innerHTML=`<div class="booking-result"><div style="display:flex;justify-content:space-between"><strong>${b.pnr}</strong><span>${b.status}</span></div><p>${b.flight.number} · ${b.flight.fromCity} → ${b.flight.toCity}</p><p>${b.flight.depart} · ${b.seats.join(", ")||"Unassigned"} · $${b.total}</p>${b.status==="Confirmed"?`<button class="cancel-btn" id="cancelBtn">Cancel booking</button>`:""}</div>`;
  const cancel=$("#cancelBtn");
  if(cancel)cancel.onclick=async()=>{
    if(!confirm("Cancel this booking?"))return;
    const c=await fetch(`/api/bookings/${pnr}/cancel`,{method:"POST"});
    const cd=await c.json();
    if(c.ok){alert(`Booking cancelled. Refund: $${cd.booking.refund}`);$("#pnrForm").dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}
  };
});
