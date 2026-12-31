# clt-house-finder

An open-source saved-listings map app for the **Charlotte, Mint Hill, and Matthews, NC** area.

Paste listing URLs from **Zillow**, **Apartments.com**, or **Realtor.com**, organize them into custom lists (e.g., *Apartments*, *2-Car Townhomes*, *Houses*), and filter your saved pins directly on the map.

## Architecture

- **Frontend:** Angular + TypeScript + Leaflet (`CartoDB Voyager` tiles)
- **Backend (planned):** AWS API Gateway (HTTP API) + AWS Lambda (Node.js/TypeScript) + Amazon DynamoDB
- **Auth (planned):** Amazon Cognito (with local Guest mode for instant preview)
- **Hosting & IaC (planned):** AWS S3 + CloudFront provisioned with Terraform

## Getting Started

```bash
cd frontend
npm install
npm start
```

## License

MIT — see [LICENSE](LICENSE).
