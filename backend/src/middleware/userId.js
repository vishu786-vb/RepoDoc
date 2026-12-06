/**
 * Anonymous per-browser identity.
 *
 * The frontend generates a UUID once, stores it in localStorage, and sends it
 * with every request as the `x-user-id` header. All database reads/writes are
 * then scoped to that id, so each browser sees only its own history.
 *
 * Requests without a valid header (curl, old tests) are treated as the shared
 * 'anonymous' user, which also owns all records created before this feature.
 */

const USER_ID_PATTERN = /^[a-zA-Z0-9-]{8,64}$/;

function attachUserId(req, res, next) {
  const raw = req.headers['x-user-id'];
  if (typeof raw === 'string' && USER_ID_PATTERN.test(raw.trim())) {
    req.userId = raw.trim().toLowerCase();
  } else {
    req.userId = 'anonymous';
  }
  next();
}

module.exports = { attachUserId, USER_ID_PATTERN };
