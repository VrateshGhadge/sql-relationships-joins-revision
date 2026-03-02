import { Client } from 'pg';

export class PostgresService {
  private client: Client;

  constructor() {
    // Connects to the local Docker container on mapped port 5432
    this.client = new Client({
      user: 'postgres',
      host: 'localhost',
      database: 'postgres',
      password: 'mysecretpassword',
      port: 5432,
    });
  }

  async init() {
    await this.client.connect();
    console.log("Connected to PostgreSQL Docker Container");
    await this.setupSchema();
  }


  private async setupSchema() {
    await this.client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL
      );

      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        -- Foreign key enforcing relationship between tables
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, 
        amount DECIMAL(10, 2) NOT NULL
      );
    `);
  }


  async processOrder(username: string, email: string, orderAmount: number) {
    try {
      // 1. Start the transaction
      await this.client.query('BEGIN'); 

      // 2. Insert User (Parameterized)
      const insertUser = 'INSERT INTO users(username, email) VALUES($1, $2) RETURNING id';
      const userRes = await this.client.query(insertUser, [username, email]);
      const newUserId = userRes.rows[0].id;

      // 3. Insert Order (Parameterized)
      const insertOrder = 'INSERT INTO orders(user_id, amount) VALUES($1, $2)';
      await this.client.query(insertOrder, [newUserId, orderAmount]);

      // 4. Commit the transaction if everything succeeded
      await this.client.query('COMMIT'); 
      console.log(`Transaction Success: Created user ${username} with a $${orderAmount} order.`);

    } catch (error) {
      // 5. Rollback everything if ANY step fails
      await this.client.query('ROLLBACK'); 
      console.error('Transaction failed, rolled back to maintain integrity.', error);
    }
  }


  async getOrderHistory() {
    const query = `
      SELECT users.username, users.email, orders.amount 
      FROM users
      INNER JOIN orders ON users.id = orders.user_id;
    `;
    
    const res = await this.client.query(query);
    console.log("Combined Order History (INNER JOIN):");
    console.table(res.rows);
  }
}

// async function run() {
//   const db = new PostgresService();
//   await db.init();
  
//   // Test the transaction
//   await db.processOrder('Alice', 'alice@example.com', 250.50);
//   await db.processOrder('Bob', 'bob@example.com', 99.99);
  
//   // Test the JOIN
//   await db.getOrderHistory();
// }

// run();

// ==========================================
// Execution Example
// ==========================================
async function run() {
  const db = new PostgresService();
  
  // 1. Connect and ensure tables exist
  await db.init();
  
  // 2. We skip the inserts to avoid the "duplicate key" error
  // await db.processOrder('Alice', 'alice@example.com', 250.50);
  // await db.processOrder('Bob', 'bob@example.com', 99.99);
  
  // 3. Just fetch and display the data!
  await db.getOrderHistory();
}

run();