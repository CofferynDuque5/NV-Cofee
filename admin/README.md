# NV Coffe Admin

Sistema de administración para cafeterías (ERP + POS + CRM), pensado para crecer a SaaS.
Esta carpeta contiene la **fase 01 · Sistema operativo básico**.

| Módulo | Qué hace hoy |
| --- | --- |
| Acceso | Inicio de sesión con correo + PIN y roles (propietario, gerente, cajero, barista, almacenista). Cada rol ve solo sus módulos. |
| Dashboard | Ventas, pedidos, ganancia bruta, ticket promedio, ventas de la semana, productos top, métodos de pago, horas pico, alertas de stock y margen. |
| Punto de venta | Categorías, búsqueda, tamaños, complementos, notas, cupones, descuento manual, en local / para llevar / delivery, boleta / factura / nota de venta, pagos mixtos (efectivo, tarjeta, Yape, Plin, transferencia), vuelto, ticket imprimible, historial y anulación con PIN de gerente. |
| Productos y menú | Precio, costo, margen, tamaños, complementos, alérgenos, disponibilidad y visibilidad web. |
| Recetas y costos | Ficha técnica por tamaño, costo directo, ganancia y margen, precio sugerido y simulador de alza de ingredientes. |
| Inventario | Stock con mínimos y vencimientos, entradas (costo promedio ponderado), ajustes y mermas, kardex y reposición sugerida según consumo real. Cada venta descuenta ingredientes automáticamente. |
| Caja | Apertura con fondo, ingresos y egresos, efectivo esperado, arqueo por denominaciones, cierre con diferencia justificada e historial. |

El resto del menú (pedidos, cocina, mesas, clientes, finanzas, marketing, IA, sucursales…) ya está en el menú lateral como páginas de las fases 2 a 5.

## Datos de demostración

Mientras no se conecte la base de datos, la app guarda todo en el navegador (`localStorage`) con datos **ficticios** generados en `src/lib/seed.ts` (una semana de ventas, insumos y cierres de caja). Desde el menú del usuario se puede **Restablecer datos demo**.

Accesos demo: `admin@nvcoffe.pe` / PIN `1234` (propietario), `caja@nvcoffe.pe` / `1111`, `barista@nvcoffe.pe` / `2222`, `almacen@nvcoffe.pe` / `3333`, `gerente@nvcoffe.pe` / `4444`.

> El acceso demo es solo visual. En producción la autenticación y los permisos se validan en el servidor (Supabase Auth + RLS).

## Cómo ejecutarlo

```bash
cd admin
npm install
npm run dev          # http://localhost:3000
npm run build        # build de producción (Next.js)
npm run preview:build  # vista previa en un solo HTML: preview/dist/index.html
```

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 (componentes al estilo shadcn/ui) · Recharts · Zustand · lucide-react.

## Base de datos (Supabase / PostgreSQL)

`supabase/migrations/0001_fase01_base.sql` crea el esquema de la fase 01: negocio y sucursales (multi‑negocio para SaaS), perfiles con rol, catálogo, recetas, stock por sucursal, lotes, kardex, ventas, pagos, caja y auditoría, con **Row Level Security** y la función `register_sale` que registra la venta, recalcula precios y costos en el servidor, aplica cupones, valida pagos y descuenta stock en una sola transacción. Nunca se guardan datos de tarjetas.

## Estructura

```
src/app/            rutas de Next.js (login y (panel)/…)
src/views/          pantallas de cada módulo
src/components/     shell (menú lateral, barra superior) y componentes UI
src/lib/            tipos, store, cálculo de costos, menú y datos demo
supabase/           migraciones SQL
preview/            build estático de la vista previa (mismos componentes)
```
