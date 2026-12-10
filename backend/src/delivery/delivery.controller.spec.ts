import { Test, TestingModule } from '@nestjs/testing';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { DeliveryController } from './delivery.controller';
import { DeliveryService } from './delivery.service';

describe('DeliveryController', () => {
  let controller: DeliveryController;
  let deliveryService: Record<string, jest.Mock>;

  beforeEach(async () => {
    deliveryService = {
      createAssignment: jest.fn(),
      findMyAssignments: jest.fn(),
      findAssignment: jest.fn(),
      updateAssignmentStatus: jest.fn(),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [DeliveryController],
      providers: [{ provide: DeliveryService, useValue: deliveryService }],
    }).compile();

    controller = app.get<DeliveryController>(DeliveryController);
  });

  it('creates an assignment using the authenticated user', async () => {
    const user = makeUser('restaurant-owner', UserRole.RESTAURANT);
    const input = {
      orderId: 'order-id',
      deliveryPersonId: 'courier-id',
    };

    await controller.createAssignment({ user }, input);

    expect(deliveryService.createAssignment).toHaveBeenCalledWith(user, input);
  });

  it('limits the assignment list request to the authenticated courier', async () => {
    const user = makeUser('courier-id', UserRole.DELIVERY);

    await controller.findMyAssignments({ user });

    expect(deliveryService.findMyAssignments).toHaveBeenCalledWith(user.id);
  });

  it('passes the authenticated actor to status updates', async () => {
    const user = makeUser('courier-id', UserRole.DELIVERY);
    const input = { status: 'PICKED_UP' as const };

    await controller.updateAssignmentStatus('assignment-id', { user }, input);

    expect(deliveryService.updateAssignmentStatus).toHaveBeenCalledWith(
      'assignment-id',
      user,
      input,
    );
  });
});

function makeUser(id: string, role: UserRole): AuthenticatedUser {
  return {
    id,
    fullName: 'Test User',
    email: `${id}@example.com`,
    phone: null,
    role,
    isActive: true,
  };
}
