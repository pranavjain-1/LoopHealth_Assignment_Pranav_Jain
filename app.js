//------------------------------------
// CONFIG
//------------------------------------
const GROQ_URL = "http://localhost:3001/llm"; // Your backend proxy

//------------------------------------
// SPEECH RECOGNITION
//------------------------------------
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
}

//------------------------------------
// UI Elements
//------------------------------------
const micBtn = document.getElementById("micBtn");
const micLabel = document.getElementById("micLabel");
const recognizedBox = document.getElementById("recognizedBox");
const replyBox = document.getElementById("replyBox");

//------------------------------------
// Load CSV (LOCAL SEARCH DB)
//------------------------------------
let hospitals = [];

async function loadCSV() {
  const res = await fetch("hospitals.csv");
  const text = await res.text();
  const rows = text.trim().split("\n").slice(1);

  hospitals = rows.map(row => {
    const [name, city, address, inNetwork] = row.split(",");
    return {
      name: name.trim(),
      city: city.trim().toLowerCase(),
      address: address,
    };
  });

  console.log("Loaded hospitals:", hospitals);
}

loadCSV();

//------------------------------------
// LLM — function-calling (Groq)
//------------------------------------
async function askLLM(query) {
  const body = {
    model: "llama3-8b-instruct-8192",
    messages: [
      {
        role: "system",
        content: `
            You must ALWAYS output ONLY a JSON object. No explanations, no text before or after.

            Extract the following from the user's query:

            - intent: "list_hospitals" | "check_network" | "unknown"
            - city: "<city name or empty>"
            - hospital: "<hospital name or empty>"

            Examples:
            User: "Tell me 3 hospitals around Bangalore"
            {"intent":"list_hospitals","city":"bangalore","hospital":""}

            User: "Is Manipal Sarjapur in Bangalore in my network?"
            {"intent":"check_network","city":"bangalore","hospital":"manipal sarjapur"}
        `
      },
      { role: "user", content: query }
    ],
    temperature: 0
  };

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  console.log(response);

  const json = await response.json();
  let raw = json?.choices?.[0]?.message?.content || "";

  console.log("RAW LLM OUTPUT:", raw);  // <-- DEBUG

  // CLEAN THE RAW OUTPUT TO VALID JSON
  raw = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  // Try parsing JSON safely
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error("JSON parse failed. Cleaned raw:", raw);
    return { intent: "unknown", city: "", hospital: "" };
  }
}


//------------------------------------
// SEARCH FUNCTIONS (LOCAL DATABASE)
//------------------------------------
function listHospitals(city) {
  const matches = hospitals.filter(h => h.city === city.toLowerCase());
  const top3 = matches.slice(0, 3);

  if (top3.length === 0) return `No hospitals found in ${city}.`;

  return top3.map((h, i) =>
    `${i + 1}. ${h.name} (${h.address}) - ${h.inNetwork ? "In Network" : "Out of Network"}`
  ).join("\n");
}

function checkHospital(hospitalName, city) {
  const match = hospitals.find(h =>
    h.city === city.toLowerCase() &&
    h.name.toLowerCase().includes(hospitalName.toLowerCase())
  );

  if (!match) return `${hospitalName} not found in ${city}.`;

  return match.inNetwork
    ? `${match.name} in ${city} IS in your network.`
    : `${match.name} in ${city} is NOT in your network.`;
}

//------------------------------------
// Handle Query
//------------------------------------
async function handleQuery(text) {
  recognizedBox.textContent = text;

  const parsed = await askLLM(text);
  console.log("LLM parsed:", parsed);

  let reply = "";

  if (parsed.intent === "list_hospitals") {
    reply = listHospitals(parsed.city);
  } 
  else if (parsed.intent === "check_network") {
    reply = checkHospital(parsed.hospital, parsed.city);
  } 
  else {
    reply = "I can help find hospitals or check network status. Try asking again.";
  }

  replyBox.textContent = reply;
}

//------------------------------------
// BUTTON + SPEECH HANDLERS
//------------------------------------
micBtn.addEventListener("click", () => {
  if (!recognition) return alert("SpeechRecognition not supported.");

  micBtn.classList.add("listening");
  micLabel.textContent = "Listening...";
  recognition.start();
});

recognition.onresult = (event) => {
  const text = event.results[0][0].transcript;
  micBtn.classList.remove("listening");
  micLabel.textContent = "Start Conversation";
  handleQuery(text);
};

recognition.onend = () => {
  micBtn.classList.remove("listening");
  micLabel.textContent = "Start Conversation";
};
