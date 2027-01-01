import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import {
  airtimeSchema,
  dataSchema,
  electricitySchema,
  internetSchema,
  tvSchema,
  validateInternetSchema,
  validateMeterSchema,
  validateTvSchema,
} from '../wallet/wallet.schemas.js';
import {
  DATA_BUNDLES,
  DISCOS,
  INTERNET_PROVIDERS,
  NETWORKS,
  TV_PROVIDERS,
} from './catalogues.js';
import { createPaymentsService } from './payments.service.js';

export function createPaymentsRouter({ db, config }: { db: Db; config: AppConfig }): Router {
  const router = Router();
  const service = createPaymentsService({ db, config });
  const requireAuth = authenticate(db);

  const headerKey = (value: string | undefined): string | undefined => value?.trim() || undefined;

  // Catalogue endpoint so biller and bundle lists can come from the backend.
  router.get('/billers', requireAuth, (_req, res) => {
    res.json({
      networks: NETWORKS,
      dataBundles: DATA_BUNDLES,
      discos: DISCOS,
      tvProviders: TV_PROVIDERS,
      internetProviders: INTERNET_PROVIDERS,
    });
  });

  router.post('/payments/airtime', requireAuth, validateBody(airtimeSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.buyAirtime(req.body, req.auth.user.id, headerKey(req.get('Idempotency-Key'))));
  });

  router.post('/payments/data', requireAuth, validateBody(dataSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.buyData(req.body, req.auth.user.id, headerKey(req.get('Idempotency-Key'))));
  });

  router.post('/bills/electricity/validate', requireAuth, validateBody(validateMeterSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.validateMeter(req.auth.user.id, req.body));
  });

  router.post('/payments/electricity', requireAuth, validateBody(electricitySchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.payElectricity(req.body, req.auth.user.id, headerKey(req.get('Idempotency-Key'))));
  });

  router.post('/bills/tv/validate', requireAuth, validateBody(validateTvSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.validateTvCustomer(req.auth.user.id, req.body));
  });

  router.post('/payments/tv', requireAuth, validateBody(tvSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.payTv(req.body, req.auth.user.id, headerKey(req.get('Idempotency-Key'))));
  });

  router.post('/bills/internet/validate', requireAuth, validateBody(validateInternetSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.validateInternetCustomer(req.auth.user.id, req.body));
  });

  router.post('/payments/internet', requireAuth, validateBody(internetSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.payInternet(req.body, req.auth.user.id, headerKey(req.get('Idempotency-Key'))));
  });

  return router;
}
