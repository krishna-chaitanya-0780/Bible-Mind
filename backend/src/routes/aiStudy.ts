import { Router, Request, Response } from 'express';
import { generateTeluguBibleStudy } from '../services/aiStudyService';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
    try {
        const { topic, userName } = req.body;

        if (!topic) {
            return res.status(400).json({ error: 'Topic is required to generate a Bible study.' });
        }

        const studyContent = await generateTeluguBibleStudy({ topic, userName });
        
        res.json({
            success: true,
            topic,
            study: studyContent
        });
    } catch (error: any) {
        console.error('Error in /api/ai-study:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message || 'An error occurred while generating the study.' 
        });
    }
});

export default router;
