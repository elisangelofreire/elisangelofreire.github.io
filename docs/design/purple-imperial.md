# Purple Imperial Design System

## Brand Philosophy

The **Purple Imperial** design identity balances institutional credibility, calm analytical clarity, and technical precision — avoiding neon colors, bright yellows, or dark hacker clichés.

## Official Color Palette

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary Purple Imperial | `--color-purple-imperial` | `#2E1065` | Desktop sidebar, primary buttons, headings |
| Secondary Purple | `--color-purple-secondary` | `#4C1D95` | Hover states, dark-mode primary controls |
| Antique Gold | `--color-gold-antique` | `#B8860B` | Structural accents, avatar border, subtle rules |
| Accessible Dark Gold | `--color-gold-dark` | `#805B07` | High-contrast labels/kickers on light surfaces |
| Graphite | `--color-graphite` | `#30343B` | Secondary editorial copy |
| Gray | `--color-gray` | `#A1A1AA` | Muted metadata and borders |
| Lavender Background | `--color-lavender` | `#F5F3FA` | Alternating section surface |
| White | `--color-white` | `#FFFFFF` | Primary light background and cards |
| Soft Black | `--color-soft-black` | `#18181B` | Primary text (light mode) and base canvas (dark mode) |

## Target Visual Distribution (Light Theme)

- **~65%** White (`#FFFFFF`) and Lavender (`#F5F3FA`) editorial surfaces
- **~25%** Purple Imperial (`#2E1065` / `#4C1D95`) sidebar, headings, and primary actions
- **~7%** Graphite (`#30343B`), Soft Black (`#18181B`), and neutral borders
- **~3%** Antique Gold / Dark Gold (`#B8860B` / `#805B07`) restrained structural highlights

## Typography

- **Primary Sans**: `Inter` (weights 400–800) for readable UI hierarchy and long-form copy.
- **Technical Monospace**: `JetBrains Mono` (weights 400–600) for repository names, dates, section numbers, CEFR tables, and code blocks.

## Layout Rhythm & Responsiveness

- **Desktop (`>= 1024px`)**: Fixed `260px` sidebar + scrollable workspace with a minimal `60px` sticky top bar containing only 3 actions (Language switcher, Light/Dark toggle, Download CV).
- **Tablet (`768px–1023px`)**: Collapsible slide-in sidebar drawer, 2-column grids.
- **Mobile (`< 768px`)**: Single-column editorial flow with accessible tap targets and reduced-motion support (`prefers-reduced-motion: reduce`).
