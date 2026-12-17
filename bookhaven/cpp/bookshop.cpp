#include <iostream>
#include <string>
#include <vector>

using namespace std;

class Book
{
public:
    Book() {}

    Book(string title, string author, double price, string isbn)
    {
        this->title = title;
        this->author = author;
        this->price = price;
        this->isbn = isbn;
    }

    string getTitle()
    {
        return title;
    }

    string getAuthor()
    {
        return author;
    }

    double getPrice()
    {
        return price;
    }

    string getISBN()
    {
        return isbn;
    }

    void setPrice(double price)
    {
        this->price = price;
    }

    void displayBook()
    {
        cout << title << " by " << author << " ( Pounds" << price << ")" << endl;
    }

private:
    string title;
    string author;
    double price;
    string isbn;
};

class Customer
{
public:
    Customer() {}

    Customer(string name, string address, string phone)
    {
        this->name = name;
        this->address = address;
        this->phone = phone;
    }

    string getName()
    {
        return name;
    }

    string getAddress()
    {
        return address;
    }

    string getPhone()
    {
        return phone;
    }

    void placeOrder(Book book)
    {
        orders.push_back(book);
    }

    vector<Book> getOrderHistory()
    {
        return orders;
    }

    void displayOrderHistory()
    {
        if (orders.size() == 0)
        {
            cout << "No orders found for this customer." << endl;
            return;
        }

        cout << "Order history for customer " << name << ":" << endl;
        for (int i = 0; i < orders.size(); i++)
        {
            orders[i].displayBook();
        }
    }

private:
    string name;
    string address;
    string phone;
    vector<Book> orders;
};

class Order
{
public:
    Order() {}

    Order(Customer customer)
    {
        this->customer = customer;
    }

    void addBook(Book book)
    {
        books.push_back(book);
    }

    double getTotalPrice()
    {
        double total = 0;
        for (int i = 0; i < books.size(); i++)
        {
            total += books[i].getPrice();
        }
        return total;
    }

    void printInvoice()
    {
        cout << "Invoice for customer " << customer.getName() << ":" << endl;
        for (int i = 0; i < books.size(); i++)
        {
            books[i].displayBook();
        }
        cout << "Total price: Pounds" << getTotalPrice() << endl;
    }

private:
    Customer customer;
    vector<Book> books;
};

class BookShop
{
public:
    BookShop() {}

    void addBook()
    {
        string title, author, isbn;
        double price;

        cout << "Enter book title: ";
        cin.ignore();
        getline(cin, title);

        cout << "Enter book author: ";
        getline(cin, author);

        cout << "Enter book price: ";
        cin >> price;

        cout << "Enter book ISBN: ";
        cin >> isbn;

        Book book(title, author, price, isbn);
        books.push_back(book);
        cout << "Book added successfully!" << endl;
    }

    void addCustomer()
    {
        string name, address, phone;

        cout << "Enter customer name: ";
        cin.ignore();
        getline(cin, name);

        cout << "Enter customer address: ";
        getline(cin, address);

        cout << "Enter customer phone number: ";
        getline(cin, phone);

        Customer customer(name, address, phone);
        customers.push_back(customer);
        cout << "Customer added successfully!" << endl;
    }

    void placeOrder()
    {
        int customerIndex, bookIndex;

        cout << "Enter customer number: ";
        cin >> customerIndex;
        if (customerIndex < 1 || customerIndex > static_cast<int>(customers.size()))
        {
            cout << "Invalid customer number. Please try again." << endl;
            return;
        }

        cout << "Enter book number: ";
        cin >> bookIndex;
        if (bookIndex < 1 || bookIndex > static_cast<int>(books.size()))
        {
            cout << "Invalid book number. Please try again." << endl;
            return;
        }

        Order order(customers[customerIndex - 1]);
        order.addBook(books[bookIndex - 1]);
        customers[customerIndex - 1].placeOrder(books[bookIndex - 1]);
        orders.push_back(order);
        cout << "Order placed successfully!" << endl;
        order.printInvoice();
    }

    void viewOrderHistory()
    {
        int customerNum;
        cout << "Enter customer number: ";
        cin >> customerNum;

        if (customerNum < 1 || customerNum > static_cast<int>(customers.size()))
        {
            cout << "Invalid customer number. Please try again." << endl;
            return;
        }

        customers[customerNum - 1].displayOrderHistory();
    }

    void displayBooks()
    {
        if (books.empty())
        {
            cout << "No books available." << endl;
            return;
        }

        cout << "Available books:" << endl;
        for (size_t i = 0; i < books.size(); i++)
        {
            cout << i + 1 << ". ";
            books[i].displayBook();
        }
    }

    void displayCustomers()
    {
        if (customers.empty())
        {
            cout << "No customers found." << endl;
            return;
        }

        cout << "Customers:" << endl;
        for (size_t i = 0; i < customers.size(); i++)
        {
            cout << i + 1 << ". " << customers[i].getName() << endl;
        }
    }

    void displayMenu()
    {
        cout << "\n========== BOOK SHOP MANAGEMENT ==========" << endl;
        cout << "1. Add a new book" << endl;
        cout << "2. Add a new customer" << endl;
        cout << "3. Place an order" << endl;
        cout << "4. View customer order history" << endl;
        cout << "5. Display all books" << endl;
        cout << "6. Display all customers" << endl;
        cout << "7. Exit" << endl;
        cout << "Choose an option: ";
    }

    void run()
    {
        int choice;
        do
        {
            displayMenu();
            if (!(cin >> choice))
            {
                cin.clear();
                cin.ignore(10000, '\n');
                cout << "Invalid input. Please enter a number." << endl;
                continue;
            }

            switch (choice)
            {
            case 1:
                addBook();
                break;
            case 2:
                addCustomer();
                break;
            case 3:
                placeOrder();
                break;
            case 4:
                viewOrderHistory();
                break;
            case 5:
                displayBooks();
                break;
            case 6:
                displayCustomers();
                break;
            case 7:
                cout << "Exiting program. Goodbye!" << endl;
                break;
            default:
                cout << "Invalid choice. Please try again." << endl;
                break;
            }
        } while (choice != 7);
    }

private:
    vector<Book> books;
    vector<Customer> customers;
    vector<Order> orders;
};

int main()
{
    BookShop shop;
    shop.run();
    return 0;
}
