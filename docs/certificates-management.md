# Certificates Management Guide

This guide explains how to store, optimize, activate, and maintain certificate images and structured credential records in this portfolio without modifying HTML, CSS, or JavaScript code.

---

## 1. Where to Store Certificate Images

Place all verified public certificate images under `public/certificates/`, organized by category:

```text
public/certificates/
├── academic/       # University diplomas and academic degrees
├── professional/   # Vocational qualifications and technical courses
├── cybersecurity/  # Cybersecurity certifications and SOC credentials
├── ai/             # Artificial Intelligence credentials
├── cloud/          # Microsoft Azure and cloud certifications
├── languages/      # Language certifications (e.g., CLOE Français B1)
└── career/         # Career development certificates
```

**Planned default file paths configured in `src/data/certifications.json`:**
- `public/certificates/academic/unicv-degree.webp`
- `public/certificates/professional/iefpp-it-level-2.webp`
- `public/certificates/ai/google-ai-professional.webp`
- `public/certificates/career/google-job-search-ai.webp`
- `public/certificates/cybersecurity/google-cybersecurity.webp`
- `public/certificates/languages/cloe-french-b1.webp`

> **How builds work:** `vite.config.ts` includes a custom asset plugin that serves and copies **only** `.webp`, `.png`, `.jpg`, and `.jpeg` files from `public/certificates/` into `dist/certificates/`. Folder `README.md` files and any private PDFs in `public/` are automatically excluded from production builds.

---

## 2. Recommended Image Formats, Dimensions & Compression

- **Preferred format:** `WebP` (best clarity-to-size ratio for text-heavy diplomas). `PNG` and `JPEG` are also supported.
- **Full-resolution image (`image`):** `1600px` to `2000px` on the longest edge (supports crisp desktop hover magnification and Lightbox zoom up to `350%`). Target file size: `150 KB – 350 KB` at WebP quality `80–85`.
- **Optional thumbnail (`thumbnail`):** `640px` to `800px` on the longest edge (`30 KB – 80 KB`). If left empty (`""`), the portfolio automatically falls back to `image` with native lazy loading (`loading="lazy"`).
- **Aspect ratio:** Preserve the original portrait or landscape aspect ratio—never stretch or crop the document. The gallery and Lightbox always render with `object-fit: contain`.

Example conversion using `cwebp` (from the `webp` package) or ImageMagick:

```bash
cwebp -q 82 cloe-french-b1-source.png -o public/certificates/languages/cloe-french-b1.webp
```

---

## 3. Naming Conventions

Follow consistent, URL-safe filenames:
- Use **lowercase letters, numbers, and hyphens only** (`kebab-case`).
- Avoid spaces, accents, uppercase characters, or special punctuation.
- Match the filename to the credential ID and store it in the matching category folder:
  - Single image: `cloe-french-b1.webp`
  - Thumbnail (optional): `cloe-french-b1-thumb.webp`
  - Multi-page / back side: `cloe-french-b1-page-2.webp`

---

## 4. How to Add a New Certificate (`src/data/certifications.json`)

Add a new object to the `"certificates"` array in `src/data/certifications.json`. Valid `"category"` values are:
`academic`, `professional`, `cybersecurity`, `ai`, `career`, `languages`, `cloud`.
Valid `"status"` values are: `completed`, `in-progress`, `planned`.

Leave unknown or unverified fields empty (`""` or `null`)—the UI automatically hides empty metadata fields and buttons.

```json
{
  "id": "microsoft-az-900",
  "title": {
    "en": "Microsoft Certified: Azure Fundamentals (AZ-900)",
    "fr": "Microsoft Certified : Azure Fundamentals (AZ-900)",
    "pt": "Microsoft Certified: Azure Fundamentals (AZ-900)"
  },
  "issuer": "Microsoft",
  "platform": "Microsoft Learn",
  "category": "cloud",
  "level": "Fundamentals",
  "status": "completed",
  "issueDate": "2026-09",
  "expirationDate": null,
  "credentialUrl": "https://learn.microsoft.com/en-us/users/your-id/credentials/example",
  "image": "certificates/cloud/microsoft-az-900.webp",
  "thumbnail": "",
  "gallery": [],
  "skills": ["azure-cloud-security"],
  "summary": {
    "en": "Verified foundational knowledge of Azure cloud concepts, governance, identity, and core security services.",
    "fr": "Validation des fondamentaux cloud Microsoft Azure, gouvernance, identités et services de sécurité.",
    "pt": "Validação dos fundamentos de cloud Microsoft Azure, governação, identidades e serviços de segurança."
  },
  "published": true,
  "imageAvailable": true
}
```

---

## 5. How to Activate an Existing Certificate Image

All current entries in `src/data/certifications.json` start with `"imageAvailable": false` so the site never makes broken image requests before you upload your real files.

To activate the **CLOE Français B1** certificate (or any existing record):

1. Save your redacted, optimized image to:
   `public/certificates/languages/cloe-french-b1.webp`
2. Open `src/data/certifications.json` and locate `"id": "cloe-french-b1"`.
3. Fill in only the verified fields printed on your official certificate (`issuer`, `issueDate`, `expirationDate`, `credentialUrl` if available) and change `"imageAvailable"` to `true`:

```json
{
  "id": "cloe-french-b1",
  "title": {
    "en": "CLOE Français B1",
    "fr": "CLOE Français B1",
    "pt": "CLOE Français B1"
  },
  "issuer": "Verified Issuing Organization",
  "platform": "",
  "category": "languages",
  "level": "B1",
  "cefrLevel": {
    "en": "Intermediate (CEFR B1)",
    "fr": "Intermédiaire (CECRL B1)",
    "pt": "Intermédio (QECR B1)"
  },
  "status": "completed",
  "issueDate": "2025-07",
  "expirationDate": null,
  "credentialUrl": "https://example.org/verify/your-credential",
  "image": "certificates/languages/cloe-french-b1.webp",
  "thumbnail": "",
  "gallery": [],
  "skills": ["french-b1-cloe"],
  "published": true,
  "imageAvailable": true
}
```

As soon as `"imageAvailable": true` is saved:
- The certificate thumbnail appears in **Certifications & Education** with desktop hover zoom and Lightbox inspection.
- The **View Certificate** button appears on the certificate card.
- The certificate icon and **View Certificate** button automatically appear beside **French** in **Languages & Communication**, in the **CEFR table**, and on the linked skill in **Skills**.

---

## 6. How to Add Multiple Images to One Certificate

If a diploma or credential has a front/back page or an accompanying transcript/badge, add extra relative paths in the `"gallery"` array. The Lightbox will automatically display an `Image X of Y` counter, previous/next navigation, and a bottom thumbnail strip:

```json
{
  "id": "cert-unicv",
  "image": "certificates/academic/unicv-degree.webp",
  "thumbnail": "certificates/academic/unicv-degree-thumb.webp",
  "gallery": [
    "certificates/academic/unicv-degree-back.webp",
    {
      "image": "certificates/academic/unicv-diploma-supplement.webp",
      "thumbnail": "certificates/academic/unicv-diploma-supplement-thumb.webp"
    }
  ],
  "imageAvailable": true
}
```

---

## 7. Updating a Certificate from `in-progress` to `completed`

By design, credentials with `"status": "in-progress"` **never** display a certificate image or imply completion. When you finish the **Google Cybersecurity Professional Certificate**:

1. Save your certificate image to `public/certificates/cybersecurity/google-cybersecurity.webp`.
2. In `src/data/certifications.json`, locate `"id": "cert-google-cyber"`.
3. Update `"status"` to `"completed"`, set `"issueDate"`, add your verified HTTPS `"credentialUrl"` (Coursera or Credly), remove `"currentCourse"`, and set `"imageAvailable": true`:

```json
{
  "id": "cert-google-cyber",
  "title": {
    "en": "Google Cybersecurity Professional Certificate",
    "fr": "Google Cybersecurity Professional Certificate",
    "pt": "Google Cybersecurity Professional Certificate"
  },
  "issuer": "Google",
  "platform": "Coursera",
  "category": "cybersecurity",
  "level": "",
  "status": "completed",
  "issueDate": "2026-06",
  "expirationDate": null,
  "credentialUrl": "https://www.credly.com/badges/your-verified-badge-id",
  "image": "certificates/cybersecurity/google-cybersecurity.webp",
  "thumbnail": "",
  "gallery": [],
  "skills": ["assets-threats-vulns", "soc-triage", "ubuntu-linux"],
  "published": true,
  "imageAvailable": true
}
```

> The homepage **Completed Google Credentials** counter will automatically increment from `2` to `3` as soon as the status changes to `"completed"`.

---

## 8. Linking a Certificate to a Language or Skill

The portfolio links credentials dynamically by certificate `"id"`:

- **Languages (`src/data/experience.json`):** Set `"certificateId": "cloe-french-b1"` on an entry in `"languageSummary"` or `"languages"`. When that certificate has `"imageAvailable": true`, a certificate icon and **View Certificate** button automatically appear next to that language and open the Lightbox directly on the certificate.
- **Skills (`src/data/skills.json`):** Add `"certificateId": "<cert-id>"` and include `"<cert-id>"` in the `"evidence"` array of any skill item.

Example in `src/data/experience.json`:

```json
{
  "id": "lang-fr",
  "name": { "en": "French", "fr": "Français", "pt": "Francês" },
  "levelLabel": {
    "en": "B1 Intermediate, CLOE Certified",
    "fr": "B1 Intermédiaire, certifié CLOE",
    "pt": "B1 Intermédio, Certificado CLOE"
  },
  "certificateId": "cloe-french-b1"
}
```

---

## 9. Privacy & Security Recommendations Before Publishing Images

Before committing any certificate image to GitHub or publishing it online:

1. **Redact sensitive personal data:** Blur or mask phone numbers, dates of birth, home addresses, national ID / passport numbers, student IDs, and handwritten signatures.
2. **Protect private verification tokens:** If a document includes a private download code or unlisted QR code that exposes personal records, mask it before exporting the WebP file.
3. **Strip image metadata (EXIF):** Remove scanner/camera metadata (`exiftool -all= file.webp` or export via "Save for Web") before committing.
4. **Use strict HTTPS verification links:** The portfolio only renders **Verify Credential** buttons for URLs starting with `https://` and automatically adds `rel="noopener noreferrer"`.
5. **Keep private files outside `public/certificates/`:** Never place unredacted PDFs or identity documents inside `public/certificates/`.
