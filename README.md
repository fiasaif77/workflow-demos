# Workflow Demos · Fareeha Saif

**Nine small machines, one annoying job each.** Try them live at [fareehasaif.com/demos](https://fareehasaif.com/demos/), or clone and run them in a minute.

These are the open, runnable side of my work. I build AI agents and automation that run in production; that code belongs to clients and stays private. Here you can see how I think about the hard part: what a system checks, where it stops, and when it hands over to a person.

Nine runnable browser simulations across legal operations, service dispatch, purchasing, finance, support and AI rollout. Each project includes its interface, workflow logic and fictional samples. The decision traces show what the system checks, where it stops and when a person takes over.

| Project | Try this | Live demo |
| --- | --- | --- |
| [Bilingual document follow-up](conversation/) | Try the call-only reply. The workflow holds the text and routes the case to voice. | [Open](https://fareehasaif.com/conversation/) |
| [Intake and document review](intake/) | Turn a client message into a missing-document checklist, then run the clause finder on a fictional agreement. | [Open](https://fareehasaif.com/intake/) |
| [Support triage and account health](copilot/) | Triage a P1 outage, then see how the account health check weighs product usage and account notes. | [Open](https://fareehasaif.com/copilot/) |
| [Field service dispatch](dispatch/) | Combine an absence, an urgent call and a parts delay. Compare the proposed schedule and customer update drafts. | [Open](https://fareehasaif.com/dispatch/) |
| [Supplier order planning](supplier-plan/) | Compare a Friday split order with a later delivery and see the cost and quantity trade-offs. | [Open](https://fareehasaif.com/supplier-plan/) |
| [Duplicate invoice check](invoices/) | Compare an otherwise valid invoice to its purchase order and receipt. An existing posting still blocks approval. | [Open](https://fareehasaif.com/invoices/) |
| [Send rules and quiet hours](control/) | Run a batch with one send slot left to see opt-outs, duplicates, approval and deferrals. | [Open](https://fareehasaif.com/control/) |
| [Batch hold and order recovery](batch-hold/) | Quarantine an affected lot and see which orders can be recovered using clean stock. | [Open](https://fareehasaif.com/batch-hold/) |
| [Pilot timing and rollout](playbook/) | Compare manual work with assisted work, including corrections, and see how the rollout recommendation changes. | [Open](https://fareehasaif.com/playbook/) |

## Run locally

Clone this repo, start a static server with Python 3, and open the gallery.

```sh
git clone https://github.com/fiasaif77/workflow-demos.git
cd workflow-demos
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). Each demo also has a direct URL using its folder name, such as [localhost:8000/dispatch/](http://localhost:8000/dispatch/).

## How it works

Each project has its own HTML entry point. `assets/` holds the shared styles and the JavaScript for routing, scheduling, approval and metrics. Samples live in the relevant page or its JavaScript module. The implementations use deterministic rules and calculations, so every run is repeatable and the whole thing works offline: no API keys, database or backend to set up. The stylesheet links load typefaces from Google Fonts when a network connection is available.

Several demos include a **Run evaluation** panel with labeled scenarios. Run the shared checks from the repo root with a current Node.js release or Bun.

```sh
node --test
# or
bun test
```

The messaging policy uses a fictional daily cap. Every result comes from simulated inputs.

## Who made this

Fareeha Saif, AI automation specialist based in Abu Dhabi/Dubai, UAE. I build AI agents that handle email, SMS and calls in English and Spanish and bring in a person only for decisions.

- Portfolio and resume: [fareehasaif.com](https://fareehasaif.com/)
- AI agents you can talk to: [office.fareehasaif.com](https://office.fareehasaif.com/)
- Email: [email@fareehasaif.com](mailto:email@fareehasaif.com)
