// Built by tools/build.mjs from client.json + events/xmass-ferment-2026/invite.json. Edit those and rebuild; changes here are overwritten.
window.INVITE = {
  "supabaseUrl": "https://tnyqtpklljmrzmartdzh.supabase.co",
  "supabaseAnonKey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRueXF0cGtsbGptcnptYXJ0ZHpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1NDg2NDcsImV4cCI6MjExMzEyNDY0N30.d9DEn4Gmum0hpwx5K4zul5jtG9JeL7-W2uC7N-85rzU",
  "eventSlug": "xmass-ferment-2026",
  "site": "https://event.ustamagazyn.pl/xmass-ferment-2026",
  "languages": [
    "pl",
    "en"
  ],
  "voice": "we",
  "seal": {
    "initials": "U",
    "wax": "#c2301e"
  },
  "card": {
    "number": "XIX",
    "photo": "photo.jpg",
    "photoStyle": "original",
    "windowColour": "#000000",
    "titleHeavy": "FERMENT",
    "titleScript": "Xmass"
  },
  "colours": {
    "ink": "#1d1b18",
    "paper": "#e9e8e4",
    "card": "#f4eedf"
  },
  "og": {
    "host": "USTA",
    "date": "19.12.2026",
    "line": "xmass ferment · usta"
  },
  "rsvpFields": [
    {
      "id": "name",
      "type": "text",
      "required": true,
      "max": 80,
      "label": {
        "pl": "Imię i nazwisko",
        "en": "Your name"
      }
    },
    {
      "id": "attending",
      "type": "choice",
      "required": true,
      "label": {
        "pl": "Twoja odpowiedź",
        "en": "Your answer"
      },
      "options": [
        {
          "v": "yes",
          "pl": "Będę",
          "en": "I'll come"
        },
        {
          "v": "maybe",
          "pl": "Może",
          "en": "Maybe"
        }
      ]
    },
    {
      "id": "message",
      "type": "textarea",
      "max": 1000,
      "label": {
        "pl": "Wiadomość lub pytanie (opcjonalnie)",
        "en": "Message or question (optional)"
      }
    }
  ],
  "creditOnly": true,
  "rsvpHead": {
    "script": {
      "pl": "a ty?",
      "en": "and you?"
    },
    "heavy": {
      "pl": "BĘDZIESZ?",
      "en": "COMING?"
    }
  }
};
