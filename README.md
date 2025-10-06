# CryptoInvestment - Backend (Node.js / Express)

## Qué contiene
- `index.js` : servidor Express con endpoints `/api/quotes` y `/api/history`
- `schema.sql` : archivo SQL para crear la base de datos y tablas necesarias

## Requisitos
- Node.js (>=16) y npm
- MySQL Server (puedes usar MySQL local o Docker)

## Instalación y ejecución local (pasos rápidos)
1. Copia `.env.example` a `.env` y rellena las variables (especialmente CMC_PRO_API_KEY y credenciales de DB).
2. Importa `schema.sql` en tu servidor MySQL:
   - Usando CLI: `mysql -u root -p < schema.sql`
   - O usando MySQL Workbench / phpMyAdmin.
3. Instala dependencias:
   ```bash
   npm install
   ```
4. Inicia el servidor:
   ```bash
   npm start
   ```
5. Prueba en tu navegador o Postman:
   - `GET http://localhost:4000/api/quotes?symbols=BTC,ETH`
   - `GET http://localhost:4000/api/history?symbol=BTC&limit=50`

## Notas
- No pongas tu API key en GitHub. Mantén `.env` fuera de los commits.
- Si usas Windows y no tienes MySQL instalado, puedes usar Docker Compose (no incluido aquí).
