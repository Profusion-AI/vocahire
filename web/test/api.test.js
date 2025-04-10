import axios from 'axios';

const API_URL = 'http://localhost:3000/api'; // Adjust based on your local setup

describe('API Endpoints', () => {
  let userSession;

  beforeAll(async () => {
    // Simulate user login to get session
    const response = await axios.post(`${API_URL}/auth/signin`, {
      email: 'test@example.com',
      password: 'yourStrongPassword',
    });
    userSession = response.data; // Store session for further requests
  });

  test('GET /user/profile - should return user profile', async () => {
    const response = await axios.get(`${API_URL}/user/profile`, {
      headers: {
        Authorization: `Bearer ${userSession.token}`, // Use the token from the session
      },
    });
    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('email');
  });

  test('GET /subscriptions - should return user subscription details', async () => {
    const response = await axios.get(`${API_URL}/subscriptions`, {
      headers: {
        Authorization: `Bearer ${userSession.token}`, // Use the token from the session
      },
    });
    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('plan');
  });
});