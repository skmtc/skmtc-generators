import {Router, Request, Response, NextFunction} from 'express'
import {getCategoriesService} from '@/categories/services.ts'

export const app = Router()

app.get('/categories',  async (req: Request, res: Response, next: NextFunction) => {
  try {
    
    

    

    const result = await getCategoriesService({})()

    if (!result) {
      return res.status(404).send()
    }

    res.json(result)
  } catch (error) {
    next(error)
  }
})
;
