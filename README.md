<div align="center">

<img src="docs/images/logo.svg" width="96" alt="BioGuard logo, a green leaf">

# BioGuard

**Spot a plant. Report it. Restore the area.**

BioGuard helps township teams turn a photo of an invasive plant into an approved removal, new planting and a follow-up visit.

### [Try the live demo](https://etticx.github.io/BioGuard-Demo-App/)

It runs in your browser with sample data. Nothing to install.

[How it works](#how-it-works) · [The AI](#the-ai) · [Run it yourself](#run-it-yourself) · [Limits](#limits)

<img src="docs/images/hero.png" width="860" alt="BioGuard on a computer, showing a closed case with the plant removed, and on a phone, showing an AI plant match">

</div>

## Why BioGuard

Knowing a plant's name doesn't remove it. Someone has to approve the work, do it, and come back to check that the plant hasn't regrown.

BioGuard keeps all of that in one record, from the first photo to the last visit.

## How it works

### 1. Grounds staff report it

Take a photo, see the AI's suggestion, and pin the plant on the map.

<img src="docs/images/report.png" width="720" alt="Three phone screens: taking a photo, the AI result for touch-me-not, and pinning the plant on a map">

### 2. Management decides

A manager confirms the plant before any removal is assigned. AI can draft the removal and replanting plan, and the manager edits and approves it. Later, the manager checks the photos of the finished work.

<img src="docs/images/management.png" width="720" alt="Management page showing a touch-me-not report that is ready for evidence review">

### 3. Ecology restores the area

The team gets the job with its instructions, then adds photos of the removal and the new plants. The person who reported the plant sees a message when it's gone, and Ecology gets a reminder before the follow-up visit.

<img src="docs/images/restore.png" width="720" alt="Three phone screens: a new job, a message saying the reported plant has been removed, and a reminder of a follow-up visit in 3 days">

## Also included

- **English and Bahasa Melayu**, with a switch at the top right of the screen
- **Follow-up visits** set for 14 days after replanting, with late visits marked overdue
- **A PDF case report** when a case is closed

## The AI

The plant model recognises nine species. Seven are listed as invasive in Sime Darby Property's Sustainability Report 2025.

| Plant | Scientific name | Listed as invasive |
| --- | --- | :---: |
| Touch-me-not (semalu) | *Mimosa pudica* | Yes |
| Cogongrass (lalang) | *Imperata cylindrica* | Yes |
| Lead tree (petai belalang) | *Leucaena leucocephala* | Yes |
| Guava (jambu batu) | *Psidium guajava* | Yes |
| Spreading dayflower | *Commelina diffusa* | Yes |
| Malayan cherry | *Muntingia calabura* | Yes |
| Fringed spider flower | *Cleome rutidosperma* | Yes |
| Malayan banyan | *Ficus microcarpa* | No |
| Parasol leaf tree | *Macaranga tanarius* | No |

It matched about 86% of 380 test photos correctly. Those photos came from iNaturalist, and the team had seen this test set before, so results in the field may differ.

## Run it yourself

You need 64-bit Windows 10 or 11, [Python 3.12](https://www.python.org/downloads/windows/), [Node.js 24](https://nodejs.org/en/download) and [Git](https://git-scm.com/downloads). The trained model is included.

In PowerShell:

```powershell
git clone https://github.com/Etticx/BioGuard.git
cd BioGuard
.\Setup-Local.ps1
.\Start-PrivateBeta.ps1 -Mode Web
```

Then open **http://localhost:8001/** and sign in as `grounds`, `management` or `ecology`. The password for each new local account is `123`, so keep this server off the public internet.

**[Full setup guide](docs/SETUP.md):** updates, phones, optional AI drafting and common problems.

## Built with

- **Phone and web app:** Expo and React Native
- **Backend:** FastAPI
- **Plant model:** TensorFlow, EfficientNetV2B0
- **Maps:** Leaflet and OpenStreetMap
- **Plan drafting (optional):** Groq, with a local Qwen backup through Ollama

## Limits

BioGuard is a student prototype.

- It only knows nine plants, and another plant can still get a confident wrong match.
- The map covers one pilot area near Elmina Lakeside Mall.
- Maps and cloud AI need an internet connection.
- It hasn't had a field trial.

## About

Made by team S.E.E.S for the Sime Darby Property University Hackathon 2026 and ISP624 at Universiti Teknologi MARA. It is not an official Sime Darby Property product.

Screenshots come from the demo and use sample data. The [plant photo](https://www.inaturalist.org/observations/367696078) is CC0 from iNaturalist. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
