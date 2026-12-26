import { localDemoDatabaseEnabled } from '../../core/config';

export function localServiceBookingEnabled() {
  return process.env.ESTBIKE_LOCAL_SERVICE_BOOKING === 'true'
    && process.env.HOST === '127.0.0.1'
    && localDemoDatabaseEnabled();
}
