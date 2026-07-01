const form = document.getElementById('bookForm');
const titleInput = document.getElementById('title');
const authorInput = document.getElementById('author');
const isbnInput = document.getElementById('isbn');
const priceInput = document.getElementById('price');
const categoryInput = document.getElementById('category');
const yearInput = document.getElementById('publication_year');
const bookIdInput = document.getElementById('bookId');
const formMessage = document.getElementById('formMessage');
const recordsContainer = document.getElementById('recordsContainer');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const submitBtn = document.getElementById('submitBtn');

const currentYear = new Date().getFullYear();
yearInput.setAttribute('max', currentYear);

const errorRules = {
  title: {
    required: 'Book title is required.',
    pattern: 'Book title may contain only letters and spaces.',
  },
  author: {
    required: 'Author name is required.',
    pattern: 'Author name may contain only letters and spaces.',
  },
  isbn: {
    required: 'ISBN number is required.',
    pattern: 'ISBN must contain exactly 13 digits.',
  },
  price: {
    required: 'Price is required.',
    min: 'Price must be greater than 100.',
  },
  category: {
    required: 'Category is required.',
  },
  publication_year: {
    required: 'Publication year is required.',
    range: `Publication year must be between 2000 and ${currentYear}.`,
  },
};

function showFieldError(fieldName, message) {
  const messageElement = document.querySelector(`.error-message[data-for="${fieldName}"]`);
  if (messageElement) {
    messageElement.textContent = message;
  }
}

function clearFieldError(fieldName) {
  showFieldError(fieldName, '');
}

function validateField(input) {
  const value = input.value.trim();
  const name = input.name;

  if (!value) {
    showFieldError(name, errorRules[name].required);
    return false;
  }

  if (name === 'title' || name === 'author') {
    const pattern = /^[A-Za-z\s]+$/;
    if (!pattern.test(value)) {
      showFieldError(name, errorRules[name].pattern);
      return false;
    }
  }

  if (name === 'isbn') {
    const pattern = /^\d{13}$/;
    if (!pattern.test(value)) {
      showFieldError(name, errorRules[name].pattern);
      return false;
    }
  }

  if (name === 'price') {
    const numberValue = Number(value);
    if (Number.isNaN(numberValue) || numberValue <= 100) {
      showFieldError(name, errorRules[name].min);
      return false;
    }
  }

  if (name === 'publication_year') {
    const numberValue = Number(value);
    if (Number.isNaN(numberValue) || numberValue < 2000 || numberValue > currentYear) {
      showFieldError(name, errorRules[name].range);
      return false;
    }
  }

  if (name === 'category' && !value) {
    showFieldError(name, errorRules[name].required);
    return false;
  }

  clearFieldError(name);
  return true;
}

function validateForm() {
  let isValid = true;
  [titleInput, authorInput, isbnInput, priceInput, categoryInput, yearInput].forEach(input => {
    const fieldValid = validateField(input);
    if (!fieldValid) {
      isValid = false;
    }
  });
  return isValid;
}

function resetForm() {
  form.reset();
  bookIdInput.value = '';
  cancelEditBtn.classList.add('hidden');
  submitBtn.textContent = 'Register Book';
  formMessage.textContent = '';
  document.querySelectorAll('.error-message').forEach(el => el.textContent = '');
}

function setEditMode(book) {
  bookIdInput.value = book.id;
  titleInput.value = book.title;
  authorInput.value = book.author;
  isbnInput.value = book.isbn;
  priceInput.value = book.price;
  categoryInput.value = book.category;
  yearInput.value = book.publication_year;
  submitBtn.textContent = 'Update Book';
  cancelEditBtn.classList.remove('hidden');
  formMessage.textContent = 'Editing record. Submit to save changes or cancel.';
}

async function handleResponse(response) {
  if (!response.ok) {
    throw new Error('Server error, please try again.');
  }

  try {
    return await response.json();
  } catch (error) {
    const text = await response.text();
    throw new Error(`Invalid JSON response: ${text}`);
  }
}

function showMessage(message, success = true) {
  formMessage.textContent = message;
  formMessage.style.color = success ? 'var(--success)' : 'var(--danger)';
}

async function loadRecords() {
  recordsContainer.innerHTML = '<p>Loading records...</p>';

  try {
    const response = await fetch('crud.php?action=list');
    const data = await handleResponse(response);

    if (!data.success) {
      recordsContainer.innerHTML = `<p class="error-text">${data.message}</p>`;
      return;
    }

    if (data.records.length === 0) {
      recordsContainer.innerHTML = '<p>No books registered yet.</p>';
      return;
    }

    const tableHtml = [
      '<table>',
      '<thead>',
      '<tr>',
      '<th>Title</th>',
      '<th>Author</th>',
      '<th>ISBN</th>',
      '<th>Price</th>',
      '<th>Category</th>',
      '<th>Year</th>',
      '<th>Actions</th>',
      '</tr>',
      '</thead>',
      '<tbody>',
    ];

    data.records.forEach(record => {
      tableHtml.push(
        `<tr>` +
        `<td>${record.title}</td>` +
        `<td>${record.author}</td>` +
        `<td>${record.isbn}</td>` +
        `<td>${record.price}</td>` +
        `<td>${record.category}</td>` +
        `<td>${record.publication_year}</td>` +
        `<td>` +
        `<button class="record-action" data-action="edit" data-id="${record.id}">Edit</button>` +
        `<button class="record-action delete" data-action="delete" data-id="${record.id}">Delete</button>` +
        `</td>` +
        `</tr>`
      );
    });

    tableHtml.push('</tbody>', '</table>');
    recordsContainer.innerHTML = tableHtml.join('');
  } catch (error) {
    recordsContainer.innerHTML = `<p class="error-text">${error.message}</p>`;
  }
}

async function submitData() {
  const formData = new FormData(form);

  try {
    const response = await fetch('crud.php', {
      method: 'POST',
      body: formData,
    });

    const data = await handleResponse(response);
    if (data.success) {
      showMessage(data.message, true);
      resetForm();
      loadRecords();
    } else {
      showMessage(data.message, false);
    }
  } catch (error) {
    showMessage(error.message, false);
  }
}

async function handleRecordAction(event) {
  const button = event.target.closest('button.record-action');
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === 'edit') {
    try {
      const response = await fetch(`crud.php?action=get&id=${encodeURIComponent(id)}`);
      const data = await handleResponse(response);
      if (data.success) {
        setEditMode(data.record);
      } else {
        showMessage(data.message, false);
      }
    } catch (error) {
      showMessage(error.message, false);
    }
    return;
  }

  if (action === 'delete') {
    if (!confirm('Are you sure you want to delete this book?')) {
      return;
    }

    try {
      const response = await fetch(`crud.php?action=delete&id=${encodeURIComponent(id)}`);
      const data = await handleResponse(response);
      if (data.success) {
        showMessage(data.message, true);
        if (bookIdInput.value === id) {
          resetForm();
        }
        loadRecords();
      } else {
        showMessage(data.message, false);
      }
    } catch (error) {
      showMessage(error.message, false);
    }
  }
}

form.addEventListener('input', event => {
  const target = event.target;
  if (['title', 'author', 'isbn', 'price', 'category', 'publication_year'].includes(target.name)) {
    validateField(target);
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!validateForm()) {
    showMessage('Please fix validation errors before submitting.', false);
    return;
  }
  submitData();
});

cancelEditBtn.addEventListener('click', () => {
  resetForm();
});

recordsContainer.addEventListener('click', handleRecordAction);

window.addEventListener('DOMContentLoaded', () => {
  loadRecords();
});


