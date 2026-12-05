# JoaTech — Desarrollo Web & Soluciones Digitales

Sitio web corporativo y vitrina de proyectos de **JoaTech**, construido con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, animaciones avanzadas (`Framer Motion`, `Three.js`, `OGL`) y validación de formularios con `React Hook Form` + `Zod`.

🔗 **Sitio en Vivo:** [joa-tech-desarrollo-web.vercel.app](https://joa-tech-desarrollo-web.vercel.app/)

---

## Arquitectura y Stack

* **Framework:** Next.js (App Router) + React + TypeScript
* **Estilos & UI:** Tailwind CSS v4, `lucide-react`, `framer-motion`, `lottie-react`
* **Gráficos 3D / WebGL:** `three`, `ogl`, `postprocessing`
* **Formularios & Validación:** `react-hook-form`, `zod`, `@hookform/resolvers`
* **Backend / API Routes:** `app/api/contact/route.ts` para recepción y validación de consultas y cotizaciones

---

## Instalación y Uso Local

### 1. Clonar e instalar dependencias
```bash
git clone https://github.com/joak1267/JoaTech-Desarrollo-Web.git
cd JoaTech-Desarrollo-Web
npm install
```

### 2. Variables de entorno (opcional para envío real de emails)
Creá un archivo `.env.local` si configurás envío de correos vía Resend:
```env
RESEND_API_KEY=your-resend-api-key
```

### 3. Levantar en desarrollo
```bash
npm run dev
```
Abrí [http://localhost:3000](http://localhost:3000) en tu navegador.

### 4. Build de producción y lint
```bash
npm run lint
npm run build
npm run start
```

---

## Estructura del Proyecto

```text
JoaTech-Desarrollo-Web/
├── app/             # Rutas App Router, layouts y API routes (/api/contact)
├── components/      # Componentes modulares de UI, secciones y efectos WebGL
├── hooks/           # Custom hooks de React
├── lib/             # Utilidades, validaciones y helpers
└── public/          # Assets estáticos y previews de proyectos
```

---

## Autor

**Joaquín Gil Apesteguia** · [GitHub](https://github.com/joak1267) · [Portafolio](https://portafolio-joa-tech.vercel.app/)
