import { z } from "zod";
import { Money, ISODate, EntityId } from "./common";

/**
 * Schemas de /api/finance.
 *
 * Match EXATO dos campos consumidos hoje em `src/routes/finance.ts`:
 * `supplierName|customerName`, `amount` (Money), `dueDate` (ISODate),
 * `branchId` (EntityId), `costCenterId?` (EntityId).
 */

export const PayableCreate = z.object({
  supplierName: z.string().min(1, "supplierName é obrigatório").max(200),
  amount: Money,
  dueDate: ISODate,
  branchId: EntityId,
  costCenterId: EntityId.optional(),
});
export type PayableCreateInput = z.infer<typeof PayableCreate>;

export const ReceivableCreate = z.object({
  customerName: z.string().min(1, "customerName é obrigatório").max(200),
  amount: Money,
  dueDate: ISODate,
  branchId: EntityId,
  costCenterId: EntityId.optional(),
});
export type ReceivableCreateInput = z.infer<typeof ReceivableCreate>;
