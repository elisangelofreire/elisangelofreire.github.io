# Guia de Manutenção do Portefólio Profissional

> **Idioma:** Português Europeu (`pt-PT`)  
> **Público-alvo:** Manutenção independente pelo proprietário do website, em ambiente Ubuntu Linux, sem dependência de ferramentas de IA.  
> **Stack técnica:** HTML5 semântico, CSS modular nativo (sem frameworks), JavaScript modular (ES Modules), Vite (compilador estático), Node.js (geração de conteúdo estático, SEO e validações).

---

## Tabela de Referência Rápida: Que Ficheiro Editar?

Consulte esta tabela sempre que precisar de localizar rapidamente o ficheiro exato para uma tarefa de manutenção:

| Tarefa de Manutenção | Ficheiros Exatos a Editar | Comando de Verificação |
| :--- | :--- | :--- |
| **Alterar nome público, email profissional, GitHub, LinkedIn ou domínio de produção** | `src/config/site.config.js` | `npm run build && npm run seo:validate` |
| **Editar biografia, textos da página inicial, menus e etiquetas de interface** | `src/i18n/en.json`, `src/i18n/fr.json`, `src/i18n/pt.json` | `npm run typecheck && npm run build` |
| **Atualizar competências técnicas e níveis/evidências** | `src/data/skills.json` | `npm run typecheck && npm run build` |
| **Atualizar experiência profissional e formação** | `src/data/experience.json` e `src/data/timeline.json` | `npm run typecheck && npm run build` |
| **Adicionar ou editar certificações e ligações externas** | `src/data/certifications.json` | `npm run test:security && npm run build` |
| **Atualizar estrutura ou textos específicos da página de CV** | `src/features/cvRenderer.js`, `src/data/experience.json`, `src/data/skills.json`, `src/data/certifications.json`, `src/i18n/{en,fr,pt}.json` | `npm run typecheck && npm run build` |
| **Alterar a fotografia de perfil** | `static/profile-photo.jpg`, `static/profile-photo.webp`, `static/profile-photo-164.webp` | `npm run build && npm run seo:validate` |
| **Escrever ou publicar um artigo técnico (Obsidian)** | Novo ficheiro `.md` em `content/articles/` (a partir de `content/articles/_template.md`) | `npm run build && npm run seo:validate` |
| **Adicionar uma nova categoria de artigos** | `src/data/articles.json` + rótulos em `src/i18n/{en,fr,pt}.json` (`blog.categories`) | `npm run build && npm run seo:validate` |
| **Adicionar um projeto ao portefólio** | `src/data/projects.json` e, opcionalmente, write-up em `content/projects/` (`_template.md`) | `npm run build && npm run seo:validate` |
| **Adicionar um laboratório de cibersegurança** | `src/data/labs.json` e, opcionalmente, write-up em `content/labs/` (`_template.md`) | `npm run build && npm run seo:validate` |
| **Alterar cores (Imperial Purple, Antique Gold, modo claro/escuro) ou tipografia** | `src/styles/tokens.css` (e `src/styles/typography.css` para escalas tipográficas) | `npm run build` |
| **Ajustar estilos de secções, componentes, artigos ou impressão** | `src/styles/{base,layout,navigation,components,sections,article,responsive,print}.css` | `npm run build` |
| **Editar páginas de Política de Privacidade ou Aviso Legal** | `src/i18n/{en,fr,pt}.json` (secções `privacyPolicy` e `legalNotice`) e `src/features/policyRenderer.js` | `npm run build && npm run seo:validate` |
| **Alterar validação ou geração de páginas estáticas, sitemap ou RSS** | `scripts/publishing/*.mjs`, `scripts/lib/content-engine.mjs`, `scripts/lib/seo-engine.mjs` | `npm run typecheck && npm run test:security && npm run build && npm run seo:validate` |
| **Rever ou atualizar o fluxo de publicação automática (GitHub Pages)** | `.github/workflows/deploy.yml` | Push para `main` ou `workflow_dispatch` |

---

## 1. Estrutura de Pastas do Projeto

A estrutura do repositório separa de forma clara **conteúdo editorial**, **dados estruturados**, **código-fonte visual e funcional**, **scripts de compilação** e **saída gerada**:

```text
.
├── index.html                    # Página inicial principal
├── blog/index.html               # Diretório de artigos técnicos
├── projects/index.html           # Diretório de projetos
├── labs/index.html               # Diretório de laboratórios de cibersegurança
├── cv/index.html                 # Página do Curriculum Vitae (acesso seguro)
├── privacy/index.html            # Política de privacidade
├── legal/index.html              # Aviso legal
│
├── content/                      # Conteúdo Markdown compatível com Obsidian
│   ├── articles/                 # Artigos técnicos (.md) e _template.md
│   ├── projects/                 # Estudos de caso detalhados (.md) e _template.md
│   └── labs/                     # Relatórios detalhados de laboratórios (.md) e _template.md
│
├── src/                          # Código-fonte do website
│   ├── main.js                   # Ponto de entrada da página inicial
│   ├── config/
│   │   ├── site.config.js        # Identidade, URLs oficiais, GitHub, domínio de produção
│   │   └── content-schema.js     # Esquema partilhado de idiomas, estados e visibilidade
│   ├── data/                     # Dados estruturados em JSON (fonte única de verdade)
│   │   ├── articles.json         # Categorias permitidas de artigos
│   │   ├── certifications.json   # Certificações e ligações externas verificáveis
│   │   ├── experience.json       # Experiência profissional e formação académica
│   │   ├── labs.json             # Catálogo estruturado de laboratórios
│   │   ├── projects.json         # Catálogo estruturado de projetos
│   │   ├── skills.json           # Matriz de competências técnicas
│   │   ├── timeline.json         # Cronologia de percurso profissional
│   │   └── generated/            # Manifestos JSON gerados automaticamente (não editar à mão)
│   ├── i18n/                     # Dicionários de tradução (carregamento dinâmico por idioma)
│   │   ├── en.json               # Inglês
│   │   ├── fr.json               # Francês (fr-FR)
│   │   └── pt.json               # Português Europeu (pt-PT)
│   ├── styles/                   # CSS modular (compilado num único ficheiro em produção)
│   │   ├── main.css              # Ponto de entrada com a ordem exata da cascata
│   │   ├── tokens.css            # Variáveis de cor, tipografia, espaçamento e modo escuro
│   │   ├── base.css              # Reset, fontes locais, links de salto e acessibilidade
│   │   ├── typography.css        # Escala de títulos e parágrafos
│   │   ├── layout.css            # Contentores e estrutura da grelha principal
│   │   ├── navigation.css        # Barra lateral, barra superior e menu móvel
│   │   ├── components.css        # Botões, etiquetas, cartões, modais e alertas
│   │   ├── sections.css          # Estilos das secções do portefólio, CV, projetos e labs
│   │   ├── article.css           # Tipografia editorial, índice, blocos de código e tabelas
│   │   ├── responsive.css        # Adaptações para tablet e telemóvel
│   │   └── print.css             # Regras de impressão
│   ├── features/                 # Módulos funcionais independentes
│   │   ├── homeSectionsRenderer.js # Renderização das secções da página inicial
│   │   ├── portfolioRenderer.js  # Filtros e cartões de projetos
│   │   ├── labsRenderer.js       # Filtros e cartões de laboratórios
│   │   ├── blogRenderer.js       # Listagem e pesquisa de artigos
│   │   ├── certificateRenderer.js# Cartões compactos de certificações
│   │   ├── cvRenderer.js         # Renderização preguiçosa (lazy) da página de CV
│   │   ├── contactForm.js        # Formulário de contacto e cópia segura
│   │   ├── scrollSpy.js          # Navegação por âncoras, histórico e scroll-spy
│   │   ├── shareModal.js         # Modal de partilha de página
│   │   ├── policyRenderer.js     # Renderização de Privacidade e Aviso Legal
│   │   └── statusBadge.js        # Etiquetas de estado de projetos/labs
│   ├── pages/                    # Entradas ligeiras para cada página autónoma
│   ├── shared/                   # Utilitários partilhados (bootstrap, i18n, tema, shell, modal)
│   └── utils/safeDom.js          # Criação segura de elementos DOM e validação `safeHref()`
│
├── static/                       # Ficheiros estáticos copiados diretamente para dist/
│   ├── favicon.svg               # Ícone do navegador
│   ├── og-default.png            # Imagem de partilha social por defeito (OpenGraph)
│   ├── profile-photo.jpg         # Fotografia de perfil (fallback JPEG)
│   ├── profile-photo.webp        # Fotografia de perfil em WebP (alta resolução)
│   ├── profile-photo-164.webp    # Fotografia de perfil em WebP (miniaturas 164px)
│   ├── theme-init.js             # Script anti-flash do modo escuro (compatível com CSP)
│   ├── 404.html                  # Página de erro 404
│   ├── fonts/                    # Tipos de letra locais (Inter e JetBrains Mono em .woff2)
│   ├── sitemap.xml               # Gerado automaticamente pelo build
│   ├── robots.txt                # Gerado automaticamente pelo build
│   └── rss/{en,fr,pt}.xml        # Feeds RSS 2.0 gerados automaticamente pelo build
│
├── scripts/                      # Motor de geração estática, SEO, tradução e testes
│   ├── generate-content.mjs      # Orquestrador principal (`npm run content:build`)
│   ├── publishing/               # Módulos do motor de publicação (artigos, projetos, labs, manifestos)
│   ├── lib/                      # Utilitários partilhados de Markdown/HTML e SEO
│   ├── translation/              # Motor opcional de tradução automática (desativado por defeito)
│   ├── translate-content.mjs     # CLI de gestão e validação de traduções
│   ├── validate-seo.mjs          # Validador pós-build de SEO, CSP, sitemap e RSS
│   └── test-security-guards.mjs  # Testes automatizados de regressão de segurança
│
├── en/ fr/ pt/                   # Páginas HTML geradas automaticamente (não editar à mão!)
├── dist/                         # Pacote final de produção (gerado por `npm run build`)
└── docs/                         # Documentação técnica e este guia de manutenção
```

> **Regra de ouro:** Nunca edite manualmente ficheiros dentro de `dist/`, `en/`, `fr/`, `pt/`, `src/data/generated/`, `static/sitemap.xml`, `static/robots.txt` ou `static/rss/`. Todos estes ficheiros são regenerados de raiz em cada compilação.

---

## 2. Executar o Website Localmente no Ubuntu

### Pré-requisitos

Confirme que tem o **Git** e o **Node.js 20 LTS** (ou superior) instalados no Ubuntu:

```bash
git --version
node -v
npm -v
```

Se precisar de instalar ou atualizar o Node.js 20 no Ubuntu, recomenda-se usar `nvm` (Node Version Manager):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
```

### Instalação e arranque local

1. Abra o terminal na pasta do repositório:

```bash
cd ~/caminho/para/o/repositorio
```

2. Instale as dependências exatamente conforme o `package-lock.json`:

```bash
npm ci
```

3. Inicie o servidor local de desenvolvimento:

```bash
npm run dev
```

O comando `npm run dev` gera primeiro todas as páginas estáticas (`content:build`) e inicia o Vite em `http://localhost:3000/`.

4. Para testar a versão exata de produção (minificada) antes de publicar:

```bash
npm run build
npm run preview
```

Para parar qualquer servidor local, prima `Ctrl + C` no terminal.

---

## 3. Editar a Biografia Profissional

Os textos da biografia, título profissional, resumo executivo e secção «Sobre Mim» estão nos três ficheiros de idioma:

- `src/i18n/en.json` (Inglês)
- `src/i18n/fr.json` (Francês)
- `src/i18n/pt.json` (Português Europeu)

### Como editar com segurança

1. Abra os três ficheiros num editor de texto (por exemplo, VS Code, Kate ou Nano).
2. Localize as chaves relevantes:
   - `"hero"` — título principal, subtítulo, apresentação curta e botões de ação.
   - `"about"` — parágrafos biográficos, foco profissional e valores de trabalho.
   - `"seo"` — títulos e descrições apresentados nos motores de busca.
3. Edite apenas os **valores** entre aspas à direita dos dois pontos (`:`). **Não altere o nome das chaves** à esquerda nem remova vírgulas obrigatórias do formato JSON.
4. Para alterar o nome público, o endereço de email profissional, a conta GitHub, o LinkedIn ou o domínio de produção (`elisangelofreire.github.io` ou futuramente `elisangelofreire.com`), edite:
   - `src/config/site.config.js`
5. Valide o formato JSON e compile:

```bash
npm run typecheck
npm run build
```

> **Dica:** Se alterar um parágrafo em inglês, atualize também `fr.json` e `pt.json` para manter a coerência trilingue.

---

## 4. Atualizar Competências e Experiência Profissional

### Competências técnicas (`src/data/skills.json`)

As competências estão agrupadas em `categories`. Cada competência tem:

- `id`: identificador único em minúsculas com hífenes (usado para ligar projetos e laboratórios).
- `name`: objeto multilingue `{ "en": "...", "fr": "...", "pt": "..." }`.
- `level`: nível de domínio (por exemplo, `"intermediate"`, `"foundational"`, `"practicing"`).
- `evidence`: lista de IDs de projetos ou laboratórios que comprovam a competência (ex.: `["lab-001", "javascript-calculator"]`).

### Experiência profissional e formação (`src/data/experience.json` e `src/data/timeline.json`)

1. Em `src/data/experience.json`, adicione ou edite entradas em:
   - `workExperience` — funções, organização, datas, responsabilidades e resultados em `en`, `fr` e `pt`.
   - `education` — cursos, instituições, datas e áreas de estudo.
2. Em `src/data/timeline.json`, atualize os marcos cronológicos apresentados na secção de percurso.
3. Mantenha sempre os três idiomas preenchidos (`en`, `fr`, `pt`) em cada novo registo e evite inserir dados pessoais sensíveis (morada residencial, telefone pessoal, números de identificação).
4. Verifique sempre com:

```bash
npm run typecheck && npm run build
```

---

## 5. Adicionar Certificações e Ligações Externas de Certificados

As certificações são geridas exclusivamente em `src/data/certifications.json` e apresentadas como **cartões compactos baseados em texto**, sem imagens de certificados incorporadas nem botões de transferência de PDFs.

### Como adicionar uma nova certificação

Adicione um novo objeto à lista correspondente em `src/data/certifications.json`:

```json
{
  "id": "exemplo-certificacao-2026",
  "title": {
    "en": "Certification Title",
    "fr": "Titre de la certification",
    "pt": "Título da Certificação"
  },
  "institution": "Nome da Instituição",
  "institutionUrl": "https://site-oficial-da-instituicao.example",
  "platform": "Plataforma (ex.: Coursera, TryHackMe, Credly)",
  "platformUrl": "https://plataforma.example",
  "date": "2026-04",
  "credentialUrl": "https://verificacao-oficial.example/certificado/12345",
  "category": "cybersecurity",
  "skills": ["linux", "networking"]
}
```

### Regras de segurança para ligações

- Todas as ligações externas devem começar obrigatoriamente por `https://`.
- O sistema `safeHref()` bloqueia automaticamente esquemas inseguros (`javascript:`, `data:`, URLs relativos a protocolo `//...`).
- Não coloque ficheiros `.pdf` ou capturas de certificados em `static/`. Utilize sempre a ligação oficial de verificação (`credentialUrl`).

Valide após editar:

```bash
npm run test:security && npm run build
```

---

## 6. Atualizar o CV

A página do CV (`/cv/`) é construída dinamicamente a partir dos dados estruturados já existentes, evitando duplicação:

- **Experiência e formação:** `src/data/experience.json`
- **Competências:** `src/data/skills.json`
- **Certificações:** `src/data/certifications.json`
- **Textos da página de CV e pedido autorizado:** `src/i18n/{en,fr,pt}.json` (secção `"cv"`)
- **Apresentação visual do CV:** `src/features/cvRenderer.js`

### Privacidade rigorosa dos PDFs do CV

- **Nunca** copie ficheiros `.pdf` privados para `static/`, `dist/` ou pastas públicas servidas pelo website.
- A pasta `public/assets/aistudio/` está excluída do build de produção (`vite.config.ts`) e do Git (`.gitignore`). O fluxo de CI em `.github/workflows/deploy.yml` aborta automaticamente a publicação caso detete qualquer ficheiro `.pdf` dentro de `dist/`.
- O pedido do CV completo em PDF continua a funcionar através do pedido autorizado por email profissional, preservando a privacidade de contactos telefónicos, morada e dados pessoais.

---

## 7. Alterar a Fotografia de Perfil

O website utiliza três ficheiros na pasta `static/` para otimizar o desempenho (WebP responsivo com fallback JPEG):

- `static/profile-photo.jpg` — fotografia principal (fallback universal)
- `static/profile-photo.webp` — versão WebP de alta qualidade (cartão principal)
- `static/profile-photo-164.webp` — versão WebP reduzida (164×164 px para a barra lateral)

### Passo a passo no Ubuntu

1. **Remover metadados EXIF** (localização GPS, modelo de câmara, data) antes de adicionar a nova fotografia ao repositório:

```bash
sudo apt update && sudo apt install -y libimage-exiftool-perl webp
exiftool -all= nova-foto.jpg -o static/profile-photo.jpg
```

2. **Gerar as versões WebP** (quadradas e otimizadas):

```bash
cwebp -q 82 -resize 600 0 static/profile-photo.jpg -o static/profile-photo.webp
cwebp -q 80 -resize 164 164 static/profile-photo.jpg -o static/profile-photo-164.webp
```

3. **Confirmar que a imagem original não contém EXIF e compilar:**

```bash
exiftool static/profile-photo.jpg
npm run build && npm run seo:validate
```

> **Nota:** Se alterar as dimensões reais (largura/altura) da fotografia, verifique os atributos `width` e `height` na secção do perfil em `index.html` e em `scripts/lib/content-engine.mjs` para manter o CLS (estabilidade visual) em zero.

---

## 8. Escrever Artigos com o Obsidian

A pasta `content/articles/` foi desenhada para funcionar diretamente como cofre (vault) ou subpasta do **Obsidian**.

### Fluxo de criação de um artigo

1. Duplique o modelo `content/articles/_template.md` dentro de `content/articles/` (por exemplo, `content/articles/hardening-ssh-ubuntu.en.md` ou `content/articles/hardening-ssh-ubuntu.pt.md`).
   - Os ficheiros cujo nome começa por `_` (como `_template.md`) são sempre ignorados na compilação.
2. Preencha o cabeçalho YAML (frontmatter) no topo do ficheiro:

```yaml
---
title: "Guia Prático de Hardening SSH em Servidores Ubuntu"
slug: "hardening-ssh-ubuntu"
description: "Medidas defensivas essenciais para proteger o serviço OpenSSH em ambientes Linux."
author: "Elisangelo Freire"
date: "2026-05-10"
updated: "2026-05-10"
language: "pt"
category: "cybersecurity"
tags:
  - linux
  - ssh
  - hardening
status: "draft"
visibility: "public"
containsSensitiveData: false
coverImage: ""
relatedProjects: []
relatedLabs:
  - "LAB-001"
references:
  - label: "Documentação Oficial OpenSSH"
    url: "https://www.openssh.com/manual.html"
---
```

3. **Categorias permitidas:** Consulte a lista `categories` em `src/data/articles.json`. Uma categoria fora da lista provoca um erro propositado na compilação para evitar gralhas.
4. **Regras de segurança no Markdown:**
   - HTML bruto dentro do Markdown está desativado (`html: false`) por segurança — utilize sintaxe Markdown padrão (títulos `##`, listas, tabelas, blocos de código ` ```bash `).
   - O campo `slug` deve usar apenas letras minúsculas, dígitos e hífenes (`a-z`, `0-9`, `-`).
   - Nunca inclua credenciais, tokens, chaves privadas ou endereços IP internos sensíveis.
5. **Publicar:** Enquanto `status: "draft"`, o artigo **não** é incluído no site, no manifesto, no sitemap nem nos feeds RSS. Quando estiver pronto para publicação, altere para:
   ```yaml
   status: "published"
   ```
6. **Gerar e verificar:**

```bash
npm run build && npm run seo:validate
```

O artigo ficará disponível em `/{lang}/blog/{slug}/` (ex.: `/pt/blog/hardening-ssh-ubuntu/`), listado automaticamente em `/blog/` e incluído em `static/sitemap.xml` e `static/rss/pt.xml`.

Para remover um artigo já publicado, apague o ficheiro `.md` ou altere `status: "draft"` e volte a correr `npm run build` — o motor limpa automaticamente as páginas antigas.

---

## 9. Adicionar Projetos e Laboratórios de Cibersegurança

Tanto os projetos como os laboratórios suportam **dois modos complementares**:
1. **Registo estruturado em JSON** (`src/data/projects.json` ou `src/data/labs.json`) — gera automaticamente páginas em EN, FR e PT e cartões nos diretórios `/projects/` e `/labs/`.
2. **Write-up detalhado em Markdown (opcional)** em `content/projects/` ou `content/labs/` (usando `_template.md`) — enriquece um registo JSON existente (ligando por `projectId`/`labId` ou `slug`) ou cria um caso de estudo autónomo.

### Adicionar um projeto

1. Edite `src/data/projects.json` e adicione o projeto à lista `projects` com `"published": true` e `"visibility": "public"`.
2. (Opcional) Copie `content/projects/_template.md` para `content/projects/<slug>.<lang>.md`, defina `projectId` igual ao `id` no JSON e preencha apenas as secções que se apliquem (resumo executivo, problemática, objetivos, arquitetura, implementação, segurança, desafios, resultados, lições aprendidas). Todas as secções vazias são omitidas automaticamente.
3. Compile e valide:

```bash
npm run build && npm run seo:validate
```

URL gerado: `/{lang}/projects/{slug}/`.

### Adicionar um laboratório de cibersegurança

1. Edite `src/data/labs.json` e adicione o laboratório à lista `labs` com `"published": true` e `"visibility": "public"`.
2. (Opcional) Copie `content/labs/_template.md` para `content/labs/<slug>.<lang>.md` para acrescentar blocos de comandos (`commands`), capturas de ecrã sanitizadas (`screenshots` com caminhos seguros e sem `.pdf`), mapeamentos `mitreAttack` e notas detalhadas em Markdown.
3. Compile e valide:

```bash
npm run build && npm run seo:validate
```

URL gerado: `/{lang}/labs/{slug}/`.

---

## 10. Gerir Traduções

O website suporta três idiomas completos: **Inglês (`en`)**, **Francês (`fr`)** e **Português Europeu (`pt`)**.

### Tradução manual (modo padrão e recomendado)

- **Interface e textos fixos:** Edite diretamente `src/i18n/en.json`, `src/i18n/fr.json` e `src/i18n/pt.json`.
- **Projetos, laboratórios, experiência e certificações:** Preencha os campos `{ "en": "...", "fr": "...", "pt": "..." }` nos ficheiros em `src/data/`.
- **Artigos e write-ups Markdown:** Crie um ficheiro por idioma partilhando o mesmo `slug` e `contentId` (ex.: `meu-artigo.pt.md`, `meu-artigo.en.md`, `meu-artigo.fr.md`). O motor liga automaticamente as versões irmãs («Também disponível em:») e gera etiquetas `hreflang` recíprocas.

### Motor opcional de tradução automática (desativado por defeito)

Por segurança e controlo de custos, a tradução automática está **desativada por defeito** (`CONTENT_TRANSLATION_ENABLED=false`) e não efetua quaisquer chamadas externas durante `npm run dev` ou `npm run build`.

Comandos seguros (não consomem API):

```bash
# Validar integridade multilingue e ausência de segredos
npm run translate:validate

# Verificar traduções em falta ou desatualizadas
npm run translate:check

# Simular plano de tradução e estimativa de caracteres (0 pedidos à API)
npm run translate:dry-run
```

Se, no futuro, quiser ativar a geração de traduções em falta localmente:

1. Consulte `.env.example` e `docs/automatic-translation.md`.
2. Defina as variáveis **apenas no ambiente local do terminal** (nunca faça commit de chaves API no Git nem use o prefixo `VITE_`):
   ```bash
   CONTENT_TRANSLATION_ENABLED=true \
   TRANSLATION_PROVIDER=gemini \
   GEMINI_API_KEY="a-sua-chave-privada" \
   npm run translate:missing
   ```
3. Reveja sempre os ficheiros Markdown gerados. Assim que aprovar uma tradução manualmente, marque `translationState: "approved"` ou `translationReviewed: true` no frontmatter — o motor nunca sobrescreve traduções revistas manualmente.

---

## 11. Atualizar Cores e Tipografia

A identidade visual do portefólio (**Imperial Purple `#2E1065`** e **Antique Gold `#B8860B`**) está centralizada em `src/styles/tokens.css`.

### Cores e modos claro/escuro

1. Abra `src/styles/tokens.css`.
2. No bloco `:root`, encontram-se os tokens principais de marca e o tema claro (`--color-purple-imperial`, `--color-gold-antique`, `--color-bg`, `--color-surface`, `--color-text`, etc.).
3. No bloco `[data-theme="dark"]`, encontram-se as respetivas variações de contraste para o modo escuro.
4. Altere o valor do token desejado uma única vez — toda a aplicação herda automaticamente a mudança.

### Tipografia e tipos de letra locais

- Os tipos de letra **Inter** (texto) e **JetBrains Mono** (código e metadados técnicos) são servidos localmente a partir de `static/fonts/` (sem pedidos a servidores externos, respeitando a política CSP).
- As declarações `@font-face` estão em `src/styles/base.css` e as variáveis `--font-sans` / `--font-mono` em `src/styles/tokens.css`.
- A escala de títulos está em `src/styles/typography.css`.
- `src/styles/main.css` importa os 10 módulos CSS pela ordem exata da cascata e o Vite compila tudo num **único ficheiro CSS minificado** em produção (zero pedidos HTTP adicionais).

---

## 12. Executar Testes e Compilações de Produção

Antes de fazer `git push` para o ramo `main`, execute a sequência completa de validação:

```bash
# 1. Verificação estática de tipos em todo o código-fonte e scripts
npm run typecheck

# 2. Testes automatizados de segurança (safeHref, sanitização, proteções XSS e segredos)
npm run test:security

# 3. Validação da configuração multilingue e regras de privacidade
CONTENT_TRANSLATION_ENABLED=false npm run translate:validate

# 4. Compilação completa de produção (gera páginas estáticas, manifestos, sitemap, RSS e dist/)
CONTENT_TRANSLATION_ENABLED=false npm run build

# 5. Validação pós-build de SEO, CSP, Referrer-Policy, sitemap.xml e feeds RSS
npm run seo:validate
```

> **Nota sobre `npm run lint` e `npm run typecheck`:** Ambos executam `tsc --noEmit` sobre os mesmos ficheiros definidos em `tsconfig.json`. O comando `npm run lint` existe para compatibilidade com pipelines e ferramentas externas; o fluxo de CI executa-o apenas uma vez para evitar trabalho duplicado.

Se todos os cinco comandos terminarem sem erros, a pasta `dist/` está pronta para publicação.

---

## 13. Resolução de Problemas Comuns

### A porta 3000 já está a ser utilizada
Se `npm run dev` indicar que a porta 3000 está ocupada, identifique o processo e termine-o:
```bash
lsof -i :3000
kill -9 <PID>
```

### Escrevi um artigo mas ele não aparece em `/blog/`
Verifique estes quatro pontos no frontmatter do ficheiro `.md`:
1. `status: "published"` (se estiver `"draft"`, é excluído de propósito).
2. `visibility: "public"` e `containsSensitiveData: false`.
3. O nome do ficheiro **não** começa por `_` nem se chama `README.md`.
4. Executou `npm run content:build` ou `npm run build` depois de guardar o ficheiro.

### Erro `Invalid "category"` ou `Invalid "slug"` durante `npm run build`
- O `slug` só aceita letras minúsculas sem acentos, números e hífenes (ex.: `analise-logs-linux`).
- A `category` tem de existir exatamente na lista `categories` do ficheiro correspondente (`src/data/articles.json`, `src/data/projects.json` ou `src/data/labs.json`).

### Erro `Unsafe link` ou ligação bloqueada na página
- Confirme que todas as ligações externas começam por `https://` e não contêm espaços ou caracteres de controlo.
- Caminhos de imagem locais não podem conter `..` nem apontar para ficheiros `.pdf`.

### Ficheiros antigos ou em cache após alterar muita coisa
Limpe os diretórios gerados e volte a compilar de raiz:
```bash
npm run clean
CONTENT_TRANSLATION_ENABLED=false npm run build
```

### Erro ao executar `npm ci` após mudança de ambiente
Confirme que está a usar Node.js 20+ (`node -v`). Se necessário, apague `node_modules/` e reinstale:
```bash
rm -rf node_modules
npm ci
```

---

## 14. Criar Cópias de Segurança (Backups) e Restaurar Versões Anteriores

### Opção A — Controlo de versões com Git (recomendado para o dia a dia)

Antes de qualquer alteração grande, crie um commit ou uma etiqueta (*tag*) de ponto seguro:

```bash
# Ver ficheiros alterados
git status

# Guardar um ponto de restauro antes de grandes edições
git add -A
git commit -m "Ponto de restauro antes de atualizar conteúdo"
git tag backup-$(date +%Y-%m-%d)
```

**Restaurar um ficheiro específico** para o último commit guardado:
```bash
git checkout -- caminho/do/ficheiro
```

**Reverter o último commit de forma segura** (sem apagar o histórico):
```bash
git revert HEAD
```

**Voltar temporariamente a uma etiqueta anterior para inspecionar:**
```bash
git checkout backup-2026-05-10
# Para regressar ao ramo principal:
git checkout main
```

### Opção B — Cópia de segurança offline comprimida no Ubuntu (`tar.gz`)

Para guardar uma cópia completa do projeto numa pen USB ou disco externo (excluindo `node_modules/`, `dist/` e pastas geradas, que se reconstroem facilmente):

```bash
mkdir -p ~/backups-portfolio
tar --exclude='node_modules' --exclude='dist' --exclude='.git' \
  -czf ~/backups-portfolio/portfolio-backup-$(date +%Y-%m-%d).tar.gz \
  -C ~/caminho/para/o/repositorio .
```

Para **restaurar** a partir de uma cópia `.tar.gz`:

```bash
mkdir -p ~/portfolio-restaurado
tar -xzf ~/backups-portfolio/portfolio-backup-2026-05-10.tar.gz -C ~/portfolio-restaurado
cd ~/portfolio-restaurado
npm ci
CONTENT_TRANSLATION_ENABLED=false npm run build
```

> **Boas práticas:** Mantenha sempre os seus ficheiros privados (como versões PDF completas do CV) numa pasta pessoal encriptada fora do repositório público do GitHub.
