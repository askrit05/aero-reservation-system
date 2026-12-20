const $ = (s) => document.querySelector(s);
const demoFlights = [
  {id:"AR101",airline:"Aero Royal",number:"AR 101",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"08:30",arrive:"11:15",duration:"3h 45m",fare:284},
  {id:"AR204",airline:"Aero Royal",number:"AR 204",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"12:10",arrive:"15:45",duration:"4h 05m",fare:342},
  {id:"SK412",airline:"Skyline",number:"SK 412",from:"DEL",to:"DXB",fromCity:"New Delhi",toCity:"Dubai",depart:"17:40",arrive:"21:55",duration:"4h 45m",fare:219},
  {id:"AR520",airline:"Aero Royal",number:"AR 520",from:"DXB",to:"SIN",fromCity:"Dubai",toCity:"Singapore",depart:"09:20",arrive:"20:35",duration:"7h 15m",fare:396},
  {id:"SK631",airline:"Skyline",number:"SK 631",from:"DXB",to:"SIN",fromCity:"Dubai",toCity:"Singapore",depart:"21:10",arrive:"08:25",duration:"7h 15m",fare:358},
  {id:"AR305",airline:"Aero Royal",number:"AR 305",from:"BOM",to:"LHR",fromCity:"Mumbai",toCity:"London",depart:"02:15",arrive:"09:10",duration:"9h 25m",fare:612},
  {id:"JE720",airline:"Jet East",number:"JE 720",from:"SIN",to:"NRT",fromCity:"Singapore",toCity:"Tokyo",depart:"09:05",arrive:"16:30",duration:"6h 25m",fare:438}
];
const airports=[
  {code:"DEL",name:"New Delhi",country:"India"},
  {code:"DXB",name:"Dubai",country:"UAE"},
  {code:"SIN",name:"Singapore",country:"Singapore"},
  {code:"NRT",name:"Tokyo",country:"Japan"},
  {code:"BOM",name:"Mumbai",country:"India"},
  {code:"LHR",name:"London",country:"United Kingdom"}
];
function airportCode(value){
  const search=String(value||"").trim().toLowerCase();
  return airports.find(airport=>airport.code.toLowerCase()===search||airport.name.toLowerCase()===search)?.code||"";
}
function airportLabel(code){
  const airport=airports.find(item=>item.code===code);
  return airport?`${airport.name} (${airport.code})`:code;
}
const localBookings = () => JSON.parse(localStorage.getItem("aeroBookings")||"[]");
const saveLocalBookings = (bookings) => localStorage.setItem("aeroBookings",JSON.stringify(bookings));
const today = new Date();
$("#departDate").value = today.toISOString().slice(0,10);
$("#returnDate").value = new Date(today.getTime()+7*86400000).toISOString().slice(0,10);

let searchMode="round";
let multiSegments=[{from:"DEL",to:"DXB",date:today.toISOString().slice(0,10)},{from:"DXB",to:"SIN",date:new Date(today.getTime()+86400000).toISOString().slice(0,10)}];
let multiResults=[];
let selectedItinerary=[];

["fromInput","toInput"].forEach(id=>$("#"+id).addEventListener("input",()=>{
  const input=$("#"+id);
  const code=airportCode(input.value);
  $("#"+(id==="fromInput"?"fromAirportName":"toAirportName")).textContent=code?`${airports.find(item=>item.code===code).name}, ${airports.find(item=>item.code===code).country}`:"Choose a listed airport";
}));

document.querySelectorAll(".trip").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".trip").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  searchMode=btn.dataset.trip;
  const isMulti=searchMode==="multi";
  $("#searchForm").classList.toggle("multi-mode",isMulti);
  ["#fromInput","#toInput","#departDate"].forEach(selector=>{const input=$(selector);input.required=!isMulti});
  document.querySelectorAll(".airport-field,.date-field,#swapBtn").forEach(field=>field.classList.toggle("hidden",isMulti));
  $(".return-date").classList.toggle("hidden",isMulti||searchMode==="one");
  $("#multiCityFields").classList.toggle("hidden",!isMulti);
  if(isMulti)renderMultiFields();
}));

$("#swapBtn").addEventListener("click", () => {
  const a=$("#fromInput"), b=$("#toInput");
  [a.value,b.value]=[b.value,a.value];
});

$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if(searchMode==="multi"){
    const enteredSegments=readMultiSegments();
    const segments=enteredSegments.map(segment=>({...segment,from:airportCode(segment.from),to:airportCode(segment.to)}));
    if(segments.length<2||segments.some(segment=>!segment.from||!segment.to||segment.from===segment.to)){
      alert("Enter valid departure and arrival airport codes for every leg.");
      return;
    }
    try {
      const res=await fetch("/api/flights/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({segments})});
      if(!res.ok)throw new Error("No API");
      const data=await res.json();
      renderMultiResults(data.segments,true);
    } catch {
      renderMultiResults(segments.map(segment=>({...segment,flights:demoFlights.filter(f=>f.from===segment.from&&f.to===segment.to)})),true);
    }
    return;
  }
  const from=airportCode($("#fromInput").value);
  const to=airportCode($("#toInput").value);
  if(!from||!to){alert("Choose a departure and destination from the airport suggestions.");return}
  try {
    const res=await fetch(`/api/flights?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${$("#departDate").value}`);
    if(!res.ok) throw new Error("No API");
    const data=await res.json();
    renderFlights(data.flights, from, to);
  } catch {
    renderFlights(demoFlights.filter(f=>f.from===from&&f.to===to), from, to);
  }
});

function renderMultiFields(){
  $("#multiCityFields").innerHTML=multiSegments.map((segment,index)=>`
    <div class="multi-city-row">
      <label><span>Flight ${index+1} · From</span><input type="text" list="airportList" data-segment-from="${index}" value="${segment.from}" placeholder="New Delhi"></label>
      <label><span>To</span><input type="text" list="airportList" data-segment-to="${index}" value="${segment.to}" placeholder="Dubai"></label>
      <label><span>Departure</span><input type="date" data-segment-date="${index}" value="${segment.date}"></label>
      ${index>1?`<button type="button" class="remove-leg" data-remove-leg="${index}" aria-label="Remove flight ${index+1}">×</button>`:""}
    </div>`).join("")+`
    <div class="multi-city-actions"><button type="button" class="add-leg" id="addLegBtn">+ Add another flight</button><button type="submit" class="search-btn multi-search-btn">Search flights <span>→</span></button></div>`;
  $("#multiCityFields").querySelectorAll("[data-segment-from],[data-segment-to],[data-segment-date]").forEach(input=>input.addEventListener("change",()=>{
    const index=Number(input.dataset.segmentFrom||input.dataset.segmentTo||input.dataset.segmentDate);
    if(input.dataset.segmentFrom!==undefined)multiSegments[index].from=input.value;
    if(input.dataset.segmentTo!==undefined)multiSegments[index].to=input.value;
    if(input.dataset.segmentDate!==undefined)multiSegments[index].date=input.value;
    if(input.dataset.segmentTo!==undefined&&multiSegments[index+1])multiSegments[index+1].from=input.value;
    if(input.dataset.segmentTo!==undefined&&multiSegments[index+1])renderMultiFields();
  }));
  $("#addLegBtn").onclick=()=>{
    if(multiSegments.length>=5){alert("You can add up to 5 flights.");return}
    multiSegments.push({from:multiSegments[multiSegments.length-1].to,to:"",date:today.toISOString().slice(0,10)});
    renderMultiFields();
  };
  $("#multiCityFields").querySelectorAll("[data-remove-leg]").forEach(button=>button.onclick=()=>{
    multiSegments.splice(Number(button.dataset.removeLeg),1);
    renderMultiFields();
  });
}
function readMultiSegments(){
  return [...$("#multiCityFields").querySelectorAll(".multi-city-row")].map((row,index)=>({
    from:row.querySelector(`[data-segment-from="${index}"]`).value.trim(),
    to:row.querySelector(`[data-segment-to="${index}"]`).value.trim(),
    date:row.querySelector(`[data-segment-date="${index}"]`).value
  }));
}

function renderFlights(flights, from, to){
  $("#resultsSection").classList.remove("hidden");
  $("#routeTitle").textContent=`${airportLabel(from)} to ${airportLabel(to)}`;
  $("#flightResults").innerHTML=flights.length ? flights.map(f=>`
    <article class="flight-card">
      <div class="airline"><span class="airline-logo">${f.airline.slice(0,1)}</span><div><strong>${f.airline}</strong><small>${f.number}</small></div></div>
      <div class="flight-route"><div class="flight-time">${f.depart}<small>${airportLabel(f.from)}</small></div><div class="route-track"></div><div class="flight-time">${f.arrive}<small>${airportLabel(f.to)}</small></div></div>
      <div class="flight-meta"><div class="fare">$${f.fare}<small>from · ${f.duration}</small></div></div>
      <button class="select-flight" data-id="${f.id}">Select</button>
    </article>`).join("") : `<div class="booking-result"><strong>No direct flights found.</strong><p>Try DEL to DXB or BOM to LHR.</p></div>`;
  document.querySelectorAll(".select-flight").forEach(b=>b.addEventListener("click",()=>openBooking(flights.find(f=>f.id===b.dataset.id))));
  $("#resultsSection").scrollIntoView({behavior:"smooth"});
}

function renderMultiResults(segments,resetSelections=false){
  multiResults=segments;
  if(resetSelections)selectedItinerary=Array(segments.length).fill(null);
  $("#resultsSection").classList.remove("hidden");
  $("#routeTitle").textContent=segments.map(segment=>segment.from).concat(segments.at(-1).to).map(airportLabel).join(" → ");
  const groups=segments.map((segment,index)=>`
    <section class="itinerary-leg">
      <h3>Flight ${index+1}: ${airportLabel(segment.from)} → ${airportLabel(segment.to)}${segment.date?` · ${segment.date}`:""}</h3>
      <div class="flight-list">${segment.flights.length?segment.flights.map(f=>flightCardHtml(f,index,true)).join(""):`<div class="booking-result">No flights found for this leg. Try another airport pair.</div>`}</div>
    </section>`).join("");
  $("#flightResults").innerHTML=groups+`<button id="bookItineraryBtn" class="continue-btn" disabled style="width:100%;margin-top:8px;opacity:.55">Select one flight for each leg</button>`;
  bindMultiFlightButtons();
  $("#resultsSection").scrollIntoView({behavior:"smooth"});
}
function flightCardHtml(f,index=0,multi=false){
  const chosen=multi&&selectedItinerary[index]?.id===f.id;
  return `<article class="flight-card">
    <div class="airline"><span class="airline-logo">${f.airline.slice(0,1)}</span><div><strong>${f.airline}</strong><small>${f.number}</small></div></div>
    <div class="flight-route"><div class="flight-time">${f.depart}<small>${airportLabel(f.from)}</small></div><div class="route-track"></div><div class="flight-time">${f.arrive}<small>${airportLabel(f.to)}</small></div></div>
    <div class="flight-meta"><div class="fare">$${f.fare}<small>from · ${f.duration}</small></div></div>
    <button class="select-flight ${chosen?"selected-flight":""}" data-id="${f.id}" ${multi?`data-leg="${index}"`:""}>${chosen?"Selected ✓":multi?"Select":"Select"}</button>
  </article>`;
}
function bindMultiFlightButtons(){
  document.querySelectorAll(".select-flight[data-leg]").forEach(button=>button.onclick=()=>{
    const index=Number(button.dataset.leg);
    selectedItinerary[index]=multiResults[index].flights.find(f=>f.id===button.dataset.id);
    renderMultiResults(multiResults);
  });
  const ready=selectedItinerary.length>0&&selectedItinerary.every(Boolean);
  const bookButton=$("#bookItineraryBtn");
  bookButton.disabled=!ready;
  bookButton.style.opacity=ready?"1":".55";
  bookButton.textContent=ready?`Book itinerary · $${selectedItinerary.reduce((sum,flight)=>sum+flight.fare,0)}`:"Select one flight for each leg";
  bookButton.onclick=()=>{if(ready)openBooking(selectedItinerary)};
}

let selectedFlights=[], currentStep=1, selectedSeats=[];
function openBooking(flight){
  selectedFlights=Array.isArray(flight)?flight:[flight];
  selectedSeats=Array(selectedFlights.length).fill("");
  currentStep=1;
  $("#bookingModal").classList.remove("hidden");
  renderPassenger();
}
function renderPassenger(){
  $(".stepper").innerHTML=`<span class="active">1 Passenger</span><span>2 Seats</span><span>3 Payment</span>`;
  $("#bookingContent").innerHTML=`<div class="booking-layout"><div><h2>Passenger details</h2><div class="passenger-form" style="margin-top:16px"><input id="firstName" placeholder="First name" required><input id="lastName" placeholder="Last name" required><input id="email" type="email" class="full" placeholder="Email address" required><input id="phone" class="full" placeholder="Phone number" required></div></div><div class="summary">${summaryHtml()}</div></div><button class="continue-btn" id="toSeats" style="width:220px;float:right;margin-top:18px">Choose seats →</button>`;
  $("#toSeats").onclick=()=>{if(!$("#firstName").value||!$("#lastName").value||!$("#email").value||!$("#phone").value){alert("Please complete passenger details.");return}renderSeats()};
}
function summaryHtml(){
  if(!selectedFlights.length)return "";
  const baseFare=selectedFlights.reduce((sum,flight)=>sum+flight.fare,0);
  return `<h3>Itinerary summary</h3>${selectedFlights.map(flight=>`<div class="summary-row"><span>${flight.number}<br>${airportLabel(flight.from)} → ${airportLabel(flight.to)}</span><strong>$${flight.fare}</strong></div>`).join("")}<div class="summary-row"><span>Taxes</span><strong>$${Math.round(baseFare*.14)}</strong></div><div class="summary-row total"><span>Total</span><strong>$${Math.round(baseFare*1.14)}</strong></div>`;
}
function renderSeats(){
  currentStep=2;
  $(".stepper").innerHTML=`<span>1 Passenger</span><span class="active">2 Seats</span><span>3 Payment</span>`;
  const occupied=new Set(["A1","B3","C2","D5","E4","F6"]);
  const grids=selectedFlights.map((flight,index)=>{
    let rows="";
    for(let r=1;r<=6;r++){for(const c of ["A","B","C","D","E","F"]){const id=c+r;rows+=occupied.has(id)?`<button class="seat occupied" disabled>${id}</button>`:`<button class="seat" data-flight-index="${index}" data-seat="${id}">${id}</button>`}}
    return `<h3>${flight.number} · ${airportLabel(flight.from)} to ${airportLabel(flight.to)}</h3><div class="seat-grid">${rows}</div>`;
  }).join("");
  $("#bookingContent").innerHTML=`<div class="booking-layout"><div><h2>Select seats</h2><p>Choose one preferred seat per flight, or skip a leg.</p>${grids}</div><div class="summary">${summaryHtml()}</div></div><button class="continue-btn" id="toPayment" style="width:220px;float:right;margin-top:18px">Continue to payment →</button>`;
  document.querySelectorAll(".seat:not(.occupied)").forEach(seat=>seat.onclick=()=>{
    const index=Number(seat.dataset.flightIndex);
    document.querySelectorAll(`.seat[data-flight-index="${index}"]`).forEach(item=>item.classList.remove("selected"));
    seat.classList.add("selected");
    selectedSeats[index]=seat.dataset.seat;
  });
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
  const body={flightId:selectedFlights[0].id,flightIds:selectedFlights.map(flight=>flight.id),passengers:[{title:"Mr",firstName:$("#firstName").value,lastName:$("#lastName").value}],seats:selectedSeats,cabin:"Economy",contact:{email:$("#email").value,phone:$("#phone").value},payment:{method:"Card",lastFour:$("#cardNumber").value.slice(-4)}};
  let b;
  try {
    const res=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await res.json();
    if(!res.ok){alert(data.error);return}
    b=data.booking;
  } catch {
    const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const pnr=Array.from({length:6},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
    const baseFare=selectedFlights.reduce((sum,flight)=>sum+flight.fare,0);
    b={pnr,status:"Confirmed",flight:selectedFlights[0],flights:selectedFlights,passengers:body.passengers,seats:selectedSeats,cabin:"Economy",contact:body.contact,total:Math.round(baseFare*1.14),refund:0};
    const bookings=localBookings(); bookings.push(b); saveLocalBookings(bookings);
  }
  const bookedFlights=b.flights||[b.flight];
  $("#bookingContent").innerHTML=`<div style="text-align:center;padding:30px 10px"><div style="font-size:44px;color:#2e7862">✓</div><p class="eyebrow dark">Booking confirmed</p><h1 style="font-size:34px">${b.pnr}</h1><p>${bookedFlights.map(flight=>airportLabel(flight.from)).concat(airportLabel(bookedFlights.at(-1).to)).join(" → ")}</p><div class="summary" style="max-width:520px;margin:24px auto;text-align:left"><div class="summary-row"><span>Passenger</span><strong>${b.passengers[0].firstName} ${b.passengers[0].lastName}</strong></div>${bookedFlights.map((flight,index)=>`<div class="summary-row"><span>${flight.number} · ${airportLabel(flight.from)} → ${airportLabel(flight.to)}</span><strong>${b.seats[index]||"No seat"}</strong></div>`).join("")}<div class="summary-row total"><span>Paid</span><strong>$${b.total}</strong></div></div><button class="continue-btn" id="doneBtn" style="width:220px">Done</button></div>`;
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
  const bookedFlights=b.flights||[b.flight];
  $("#pnrResult").innerHTML=`<div class="booking-result"><div style="display:flex;justify-content:space-between"><strong>${b.pnr}</strong><span>${b.status}</span></div><p>${bookedFlights.map(flight=>airportLabel(flight.from)).concat(airportLabel(bookedFlights.at(-1).to)).join(" → ")}</p>${bookedFlights.map((flight,index)=>`<p>${flight.number} · ${flight.depart} · ${b.seats[index]||"No seat"}</p>`).join("")}<strong>Total paid: $${b.total}</strong><br>${b.status==="Confirmed"?`<button class="cancel-btn" id="cancelBtn">Cancel booking</button>`:""}</div>`;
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
