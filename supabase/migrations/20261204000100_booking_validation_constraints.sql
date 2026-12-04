-- Keep API writes subject to the same floor and monetary rules as the server form.
BEGIN;

ALTER TABLE public.bookings
  DROP COLUMN remaining_amount,
  DROP COLUMN payment_status;

-- NUMERIC(12,2) rounds over-precise input before CHECK constraints can inspect it.
-- Use unconstrained NUMERIC plus explicit checks so PostgREST rejects such input.
ALTER TABLE public.bookings
  ALTER COLUMN total_amount TYPE numeric USING total_amount::numeric,
  ALTER COLUMN paid_amount TYPE numeric USING paid_amount::numeric;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_floor_range
    CHECK (floor IS NULL OR floor BETWEEN -20 AND 300),
  ADD CONSTRAINT bookings_total_amount_precision
    CHECK (total_amount <= 9999999999.99 AND total_amount = trunc(total_amount, 2)),
  ADD CONSTRAINT bookings_paid_amount_precision
    CHECK (paid_amount <= 9999999999.99 AND paid_amount = trunc(paid_amount, 2));

ALTER TABLE public.bookings
  ADD COLUMN remaining_amount numeric
    GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  ADD COLUMN payment_status text GENERATED ALWAYS AS (
    CASE
      WHEN paid_amount = 0 THEN 'unpaid'
      WHEN paid_amount = total_amount THEN 'paid'
      ELSE 'partially_paid'
    END
  ) STORED;

COMMIT;
