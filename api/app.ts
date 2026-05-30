/**
 * This is a API server
 */

import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import authRoutes from './routes/auth.js'
import usersRoutes from './routes/users.js'
import productsRoutes from './routes/products.js'
import categoriesRoutes from './routes/categories.js'
import suppliersRoutes from './routes/suppliers.js'
import membersRoutes from './routes/members.js'
import couponsRoutes from './routes/coupons.js'
import ordersRoutes from './routes/orders.js'
import reportsRoutes from './routes/reports.js'
import purchaseRoutes from './routes/purchase.js'
import inventoryRoutes from './routes/inventory.js'
import promotionsRoutes from './routes/promotions.js'

// for esm mode
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// load env
dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

/**
 * API Routes
 */
app.use('/api/auth', authRoutes)
app.use('/api/users', usersRoutes)
app.use('/api/products', productsRoutes)
app.use('/api/categories', categoriesRoutes)
app.use('/api/suppliers', suppliersRoutes)
app.use('/api/members', membersRoutes)
app.use('/api/coupons', couponsRoutes)
app.use('/api/orders', ordersRoutes)
app.use('/api/reports', reportsRoutes)
app.use('/api/purchase', purchaseRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/promotions', promotionsRoutes)

/**
 * health
 */
app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

/**
 * error handler middleware
 */
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
