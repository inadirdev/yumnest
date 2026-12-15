import { Test, TestingModule } from '@nestjs/testing';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { DeliveryController } from './delivery.controller';
import { DeliveryRatingsService } from './delivery-ratings.service';
import { DeliveryService } from './delivery.service';

describe('DeliveryController', () => {
  let controller: DeliveryController;
  let deliveryService: Record<string, jest.Mock>;
  let deliveryRatingsService: Record<string, jest.Mock>;

  beforeEach(async () => {
    deliveryService = {
      createAssignment: jest.fn(),
      listActiveDeliveryPeople: jest.fn(),
      findMyAssignments: jest.fn(),
      findAssignment: jest.fn(),
      updateAssignmentStatus: jest.fn(),
    };
    deliveryRatingsService = {
      getForOrder: jest.fn(),
      createForOrder: jest.fn(),
      getMySummary: jest.fn(),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [DeliveryController],
      providers: [
        { provide: DeliveryService, useValue: deliveryService },
        { provide: DeliveryRatingsService, useValue: deliveryRatingsService },
      ],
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

  it('lists active delivery people for assignment', async () => {
    await controller.listActiveDeliveryPeople();

    expect(deliveryService.listActiveDeliveryPeople).toHaveBeenCalled();
  });

  it('saves a customer rider rating for one delivered order', async () => {
    const user = makeUser('customer-id', UserRole.CUSTOMER);
    const input = { rating: 5, comment: 'Careful delivery' };

    await controller.createOrderRating('order-id', { user }, input);

    expect(deliveryRatingsService.createForOrder).toHaveBeenCalledWith(
      'order-id',
      user,
      input,
    );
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
