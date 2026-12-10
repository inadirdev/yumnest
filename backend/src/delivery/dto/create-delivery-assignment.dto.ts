import { IsUUID } from 'class-validator';

export class CreateDeliveryAssignmentDto {
  @IsUUID()
  orderId!: string;

  @IsUUID()
  deliveryPersonId!: string;
}
