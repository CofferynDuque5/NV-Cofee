# NV Coffe Admin

Sistema de administración para cafeterías (ERP + POS + CRM), pensado para crecer a SaaS.
Esta carpeta contiene la **fase 01 · Sistema operativo básico** y la **fase 02 · Administración completa**.

| Módulo | Qué hace hoy |
| --- | --- |
| Acceso | Inicio de sesión con correo + PIN y roles (propietario, gerente, cajero, barista, almacenista). Cada rol ve solo sus módulos. |
| Dashboard | Ventas, pedidos, ganancia bruta, ticket promedio, ventas de la semana, productos top, métodos de pago, horas pico, alertas de stock y margen. |
| Punto de venta | Categorías, búsqueda, tamaños, complementos, notas, cupones, descuento manual, en local / para llevar / delivery, boleta / factura / nota de venta, pagos mixtos (efectivo, tarjeta, Yape, Plin, transferencia), vuelto, ticket imprimible, historial y anulación con PIN de gerente. |
| Productos y menú | Precio, costo, margen, tamaños, complementos, alérgenos, disponibilidad y visibilidad web. |
| Recetas y costos | Ficha técnica por tamaño, costo directo, ganancia y margen, precio sugerido y simulador de alza de ingredientes. |
| Inventario | Stock con mínimos y vencimientos, entradas (costo promedio ponderado), ajustes y mermas, kardex y reposición sugerida según consumo real. Cada venta descuenta ingredientes automáticamente. |
| Caja | Apertura con fondo, ingresos y egresos, efectivo esperado, arqueo por denominaciones, cierre con diferencia justificada e historial. |
| **Fase 02** | |
| Empleados | Equipo con rol y tipo de pago, horario semanal editable, marcación de entrada/salida con tardanzas y propinas, planilla estimada (horas extra +25 % sobre 48 h), ventas por cajero y tiempos por barista. Exporta a Excel. |
| Proveedores y compras | Proveedores con RUC, crédito y calificación; órdenes de compra (borrador → enviada → recibida) con reposición sugerida por stock bajo; recepción que actualiza stock, kardex y costo promedio; comparación de precios; cuentas por pagar con vencimientos. |
| Clientes | CRM con búsqueda, niveles Bronce/Plata/Oro, tarjeta de puntos (1 pt por S/ 1, 100 pts = S/ 5), canje, historial y preferencias, cumpleaños con cupón, consentimiento (Ley 29733), encuestas y reclamos. El POS reconoce al cliente por nombre o teléfono y suma puntos. |
| Finanzas | Estado de resultados (IGV, costo de ventas por receta, gastos por categoría), punto de equilibrio, flujo de caja diario, gastos fijos y variables, presupuesto mensual, exportación a Excel y PDF, y bandeja de comprobantes SUNAT (envío pendiente de OSE/PSE). |
| Mesas y reservas | Plano por zonas con estado (libre, ocupada, reservada, limpieza), tiempo y cuenta de la mesa, QR del menú por mesa, reservas con canal, confirmación, llegada y no-show. El POS marca la mesa como ocupada al vender. |
| Cocina y baristas | Pantalla KDS con columnas Pendiente / Preparando / Listo, filtro barra/cocina, tiempos con alertas, prioridad, asignación de barista, checklist por ítem y aviso sonoro. Cada venta del POS crea sus comandas. |

Pedidos, reportes, notificaciones y configuración pasan a la fase 3, junto con marketing, web y delivery. IA y sucursales siguen en la fase 4.

## Datos de demostración

Mientras no se conecte la base de datos, la app guarda todo en el navegador (`localStorage`) con datos **ficticios** generados en `src/lib/seed.ts` (una semana de ventas, insumos y cierres de caja) y `src/lib/seed2.ts` (personal, proveedores, compras, clientes, gastos, mesas, reservas y comandas). Quien ya tenía datos de la fase 01 en el navegador los conserva y recibe los nuevos datos demo. Desde el menú del usuario se puede **Restablecer datos demo**.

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

`supabase/migrations/0002_fase02.sql` agrega empleados, turnos y asistencia; proveedores, precios, órdenes de compra; clientes, libro de puntos y opiniones; gastos y presupuestos; mesas y reservas; y comandas de cocina, todo con RLS por negocio y rol. Funciones del servidor: `receive_purchase` (stock + costo promedio + cuenta por pagar), `void_sale` (devuelve stock y puntos), `award_points`, `redeem_points`, `close_cash_session` (el esperado se calcula en el servidor) y un trigger que crea las comandas de barra/cocina al registrar la venta. Probado sobre PostgreSQL 16 con un esquema `auth` simulado.

## Estructura

```
src/app/            rutas de Next.js (login y (panel)/…)
src/views/          pantallas de cada módulo
src/components/     shell (menú lateral, barra superior) y componentes UI
src/lib/            tipos, store, cálculo de costos, menú y datos demo
supabase/           migraciones SQL
preview/            build estático de la vista previa (mismos componentes)
```
