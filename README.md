# Area/Volume Estimator - AI-Powered Mathematical Analysis

A MERN stack web application for estimating the area and volume of irregular shapes using photographs, powered by AI (Segment Anything Model) and mathematical theorems (Green's Theorem, Numerical Integration).

## Features

### Area Estimation (Problem 1)
- Upload photograph of irregular land/object
- Automatic boundary detection using SAM (Segment Anything Model)
- Scale calibration using known reference length
- Area calculation using **Green's Theorem**: A = ½ |Σ(xᵢyᵢ₊₁ - xᵢ₊₁yᵢ)|
- Results in multiple units (m², ft², acres, hectares)
- Step-by-step mathematical explanation for learning

### Volume Estimation (Problem 2)
- Upload multiple cross-section photographs
- Consistent scale calibration across all images
- Boundary detection for each cross-section
- Distance input between consecutive sections
- Volume integration using:
  - **Prismoidal Formula** (recommended): V = Σ(L/6) × (A₁ + 4√(A₁A₂) + A₂)
  - **Trapezoidal Rule**: V = Σ L × (A₁ + A₂) / 2
- Results in multiple units (m³, ft³, yd³, liters)
- Step-by-step mathematical explanation

### Educational Features
- **Learning Mode**: Every calculation shows step-by-step mathematical process
- **Concept Explanation**: Why each theorem/method is used
- **Visual Representation**: Detected boundaries overlaid on images
- **Formula Display**: Mathematical formulas with actual computed values
- **Data Flow**: Input → Processing → Output at each step

## Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS
- **Backend**: Node.js + Express + MongoDB (Mongoose)
- **ML Service**: Python + FastAPI + Segment Anything Model (SAM)
- **Authentication**: JWT with refresh tokens
- **State Management**: Zustand + React Context
- **Forms**: React Hook Form + Zod validation

## Prerequisites

- Node.js 18+
- Python 3.11+
- MongoDB 7+
- (Optional) NVIDIA GPU for faster SAM inference

## Quick Start

### 1. Clone and Install

```bash
# Install all dependencies
npm run install:all
```

### 2. Configure Environment

```bash
# Backend
cp backend/.env.example backend/.env
# Edit backend/.env with your settings

# Python Service
cp python-service/.env.example python-service/.env
# Edit python-service/.env with your settings
```

### 3. Download SAM Model

```bash
# Download SAM ViT-H model (2.5GB)
cd python-service
python -c "
import urllib.request
url = 'https://dl.fbaipublicfiles.com/segment_anything/sam_vit_h_4b8939.pth'
urllib.request.urlretrieve(url, 'models/sam_vit_h_4b8939.pth')
print('Model downloaded successfully!')
"
```

### 4. Start MongoDB

```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb mongo:7

# Or use local MongoDB installation
```

### 5. Run Development Servers

```bash
# Terminal 1: Python ML Service
cd python-service
python app/main.py

# Terminal 2: Backend
cd backend
npm run dev

# Terminal 3: Frontend
cd frontend
npm run dev
```

### 6. Access Application

Open http://localhost:5173 in your browser.

## Docker Deployment

```bash
# Build and start all services
docker-compose up --build

# Or run in background
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

## Project Structure

```
area-volume-estimator/
├── backend/                 # Node.js/Express API
│   ├── src/
│   │   ├── config/         # Configuration (DB, env)
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Auth, validation
│   │   ├── models/         # Mongoose models
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── utils/          # Utilities
│   │   └── validators/     # Zod schemas
│   └── uploads/            # Uploaded images
├── frontend/               # React + Vite
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── context/        # React Context providers
│   │   ├── hooks/          # Custom hooks
│   │   ├── pages/          # Page components
│   │   ├── services/       # API service
│   │   ├── styles/         # Tailwind styles
│   │   └── utils/          # Utilities
├── python-service/         # FastAPI + SAM
│   ├── app/
│   │   ├── services/       # SAM service
│   │   └── config.py       # Configuration
│   └── models/             # SAM model weights
├── docker-compose.yml
└── README.md
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/password` - Change password
- `POST /api/auth/refresh` - Refresh access token

### Projects
- `POST /api/projects` - Create project
- `GET /api/projects` - List projects (paginated)
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/images` - Upload images
- `POST /api/projects/:id/process` - Detect boundaries
- `POST /api/projects/:id/calculate-area` - Calculate area
- `POST /api/projects/:id/calculate-volume` - Calculate volume
- `GET /api/projects/:id/results/:resultId/steps` - Get calculation steps
- `POST /api/projects/:id/share` - Generate share link
- `GET /api/shared/:token` - View shared project

### Python ML Service
- `GET /health` - Health check
- `POST /detect-boundary/auto` - Auto boundary detection
- `POST /detect-boundary/points` - Point-prompted detection
- `POST /detect-boundary/box` - Box-prompted detection
- `POST /detect-boundary/multi-image` - Batch detection

## Mathematical Background

### Green's Theorem for Area
For a simple closed curve C bounding region D:
```
∮_C x dy = -∮_C y dx = ∬_D dA = Area(D)
```
Discrete form for polygon vertices (xᵢ, yᵢ):
```
A = ½ |Σ(xᵢyᵢ₊₁ - xᵢ₊₁yᵢ)|
```

### Prismoidal Formula for Volume
For cross-sectional areas A₁, A₂ at distance L:
```
V = (L/6) × (A₁ + 4√(A₁A₂) + A₂)
```
Exact for quadratic area variation (common in earthwork).

### Trapezoidal Rule for Volume
Linear interpolation between sections:
```
V = L × (A₁ + A₂) / 2
```

## SAM Model Options

| Model | Size | Speed | Accuracy |
|-------|------|-------|----------|
| vit_h | 2.5GB | Slow | Highest |
| vit_l | 1.2GB | Medium | High |
| vit_b | 375MB | Fast | Good |

Change in `python-service/.env`:
```
SAM_MODEL_TYPE=vit_b  # or vit_l, vit_h
```

## Environment Variables

### Backend (.env)
| Variable | Description | Default |
|----------|-------------|---------|
| NODE_ENV | Environment | development |
| PORT | Server port | 5000 |
| MONGODB_URI | MongoDB connection | mongodb://localhost:27017/area-volume-estimator |
| JWT_SECRET | Access token secret | (required) |
| JWT_REFRESH_SECRET | Refresh token secret | (required) |
| PYTHON_SERVICE_URL | ML service URL | http://localhost:8000 |
| FRONTEND_URL | Frontend URL for CORS | http://localhost:5173 |

### Python Service (.env)
| Variable | Description | Default |
|----------|-------------|---------|
| SAM_MODEL_TYPE | SAM variant | vit_h |
| SAM_CHECKPOINT_PATH | Model path | ./models/sam_vit_h_4b8939.pth |
| DEVICE | cuda/cpu | cuda if available |
| PORT | Service port | 8000 |

## Development

### Run Tests
```bash
# Backend
cd backend && npm test

# Frontend
cd frontend && npm test
```

### Linting
```bash
# Backend
cd backend && npm run lint

# Frontend
cd frontend && npm run lint
```

## Production Deployment

1. Set `NODE_ENV=production` in backend
2. Use strong JWT secrets (min 32 chars)
3. Configure MongoDB with authentication
4. Use HTTPS (reverse proxy with nginx)
5. Set up proper CORS origins
6. Use process manager (PM2) for Node.js
7. Use gunicorn/uvicorn workers for Python service

## Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## License

MIT License - see LICENSE file for details.

## Acknowledgments

- [Segment Anything Model (SAM)](https://github.com/facebookresearch/segment-anything) by Meta AI
- [Green's Theorem](https://en.wikipedia.org/wiki/Green%27s_theorem) - Vector calculus
- [Numerical Integration](https://en.wikipedia.org/wiki/Numerical_integration) methods
- [Turf.js](https://turfjs.org/) - Geospatial analysis
- [Math.js](https://mathjs.org/) - Mathematical computations

## Support

For issues and feature requests, please open a GitHub issue.