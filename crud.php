<?php
header('Content-Type: application/json; charset=utf-8');

$host = 'localhost';
$user = 'root';
$password = '';
$dbName = 'library_db';

function sendResponse($success, $message, $data = []) {
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $message,
    ], $data));
    exit;
}

try {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    $conn = new mysqli($host, $user, $password);
    $conn->set_charset('utf8mb4');

    $conn->query("CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci");
    $conn->select_db($dbName);

    $createTable = "CREATE TABLE IF NOT EXISTS books (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        author VARCHAR(255) NOT NULL,
        isbn VARCHAR(13) NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        category VARCHAR(100) NOT NULL,
        publication_year INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

    $conn->query($createTable);
} catch (Exception $e) {
    sendResponse(false, 'Database connection failed: ' . $e->getMessage());
}

$action = $_GET['action'] ?? null;

function validateInput($data) {
    $errors = [];
    $data = array_map('trim', $data);

    if (empty($data['title'])) {
        $errors[] = 'Book title is required.';
    } elseif (!preg_match('/^[A-Za-z\s]+$/', $data['title'])) {
        $errors[] = 'Book title may contain only letters and spaces.';
    }

    if (empty($data['author'])) {
        $errors[] = 'Author name is required.';
    } elseif (!preg_match('/^[A-Za-z\s]+$/', $data['author'])) {
        $errors[] = 'Author name may contain only letters and spaces.';
    }

    if (empty($data['isbn'])) {
        $errors[] = 'ISBN number is required.';
    } elseif (!preg_match('/^\d{13}$/', $data['isbn'])) {
        $errors[] = 'ISBN must contain exactly 13 digits.';
    }

    if ($data['price'] === '' || !is_numeric($data['price'])) {
        $errors[] = 'Price is required.';
    } elseif (floatval($data['price']) <= 100) {
        $errors[] = 'Price must be greater than 100.';
    }

    if (empty($data['category'])) {
        $errors[] = 'Category is required.';
    }

    $year = intval($data['publication_year'] ?? 0);
    $currentYear = intval(date('Y'));
    if ($data['publication_year'] === '' || !is_numeric($data['publication_year'])) {
        $errors[] = 'Publication year is required.';
    } elseif ($year < 2000 || $year > $currentYear) {
        $errors[] = "Publication year must be between 2000 and $currentYear.";
    }

    return [$errors, $data];
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if ($action === 'list') {
        $result = $conn->query('SELECT id, title, author, isbn, price, category, publication_year FROM books ORDER BY id DESC');
        $records = [];
        while ($row = $result->fetch_assoc()) {
            $records[] = $row;
        }
        sendResponse(true, 'Records loaded successfully.', ['records' => $records]);
    }

    if ($action === 'get' && isset($_GET['id'])) {
        $id = intval($_GET['id']);
        $stmt = $conn->prepare('SELECT id, title, author, isbn, price, category, publication_year FROM books WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $result = $stmt->get_result();
        $record = $result->fetch_assoc();
        if ($record) {
            sendResponse(true, 'Record found.', ['record' => $record]);
        }
        sendResponse(false, 'Record not found.');
    }

    if ($action === 'delete' && isset($_GET['id'])) {
        $id = intval($_GET['id']);
        $stmt = $conn->prepare('DELETE FROM books WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        if ($stmt->affected_rows > 0) {
            sendResponse(true, 'Book deleted successfully.');
        }
        sendResponse(false, 'Unable to delete the book.');
    }

    sendResponse(false, 'Invalid request.');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = [
        'id' => $_POST['id'] ?? '',
        'title' => $_POST['title'] ?? '',
        'author' => $_POST['author'] ?? '',
        'isbn' => $_POST['isbn'] ?? '',
        'price' => $_POST['price'] ?? '',
        'category' => $_POST['category'] ?? '',
        'publication_year' => $_POST['publication_year'] ?? '',
    ];

    list($errors, $validated) = validateInput($input);
    if (!empty($errors)) {
        sendResponse(false, implode(' ', $errors));
    }

    if (!empty($validated['id'])) {
        $id = intval($validated['id']);
        $stmt = $conn->prepare('UPDATE books SET title = ?, author = ?, isbn = ?, price = ?, category = ?, publication_year = ? WHERE id = ?');
        $stmt->bind_param(
            'sssdsii',
            $validated['title'],
            $validated['author'],
            $validated['isbn'],
            $validated['price'],
            $validated['category'],
            $validated['publication_year'],
            $id
        );
        $stmt->execute();
        if ($stmt->affected_rows >= 0) {
            sendResponse(true, 'Book updated successfully.');
        }
        sendResponse(false, 'No changes were made.');
    }

    $stmt = $conn->prepare('INSERT INTO books (title, author, isbn, price, category, publication_year) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->bind_param(
        'sssdsi',
        $validated['title'],
        $validated['author'],
        $validated['isbn'],
        $validated['price'],
        $validated['category'],
        $validated['publication_year']
    );
    $stmt->execute();

    if ($stmt->insert_id > 0) {
        sendResponse(true, 'Book registered successfully.');
    }

    sendResponse(false, 'Unable to register the book.');
}

sendResponse(false, 'Request method not supported.');
