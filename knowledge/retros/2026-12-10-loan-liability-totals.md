# Loan liability totals

Accounts, Home, and Reports use the same balance summary. The liabilities total includes outstanding loan and credit card balances. A loan expense increases liabilities when its balance updates, and repayment reduces them. The shared asset total includes credits and subtracts overdrawn asset balances so that assets minus liabilities equals net worth.

## Verification

- Regression tests cover a loan expense, partial repayment, full payoff, currency conversion, credit balances, and overdrawn assets.
- Lint, the production build, and the full app and redesign test suites passed using the installed tools.

## Backlog

- Verify the displayed totals after saving a loan expense in a live browser session. The local backend was unavailable during validation.
