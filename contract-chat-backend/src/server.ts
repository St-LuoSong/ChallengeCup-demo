import logger from '../middlewares/logger.js';
import { app } from './app.ts';
import { Config } from './config/env.ts';

const PORT = Config.PORT;

app.listen(PORT, () => {
  logger.info(`Server running http://localhost:${PORT}/login`);
});

