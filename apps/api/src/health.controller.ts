import { Controller, Get } from '@nestjs/common';
import { calculateBill, formatINR, rupees } from '@momu/shared';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return { ok: true, service: 'momu-api' };
  }

  /** Proves the shared bill calculator works on the server too. */
  @Get('bill/sample')
  sampleBill() {
    const bill = calculateBill({
      items: [
        { price: rupees(120), qty: 1 },
        { price: rupees(70), qty: 1 },
        { price: rupees(60), qty: 1 },
      ],
      packaging: rupees(15),
    });
    return { ...bill, totalText: formatINR(bill.total) };
  }
}
