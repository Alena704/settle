-- Guests can complete only the check-in transition for their own active booking.
-- Electronic door opening remains simulated by the application.
CREATE OR REPLACE FUNCTION public.complete_guest_check_in(p_booking_id uuid)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  changed_rows integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR (auth.jwt() -> 'app_metadata' ->> 'role') IS DISTINCT FROM 'guest' THEN
    RETURN false;
  END IF;

  UPDATE public.bookings AS b
  SET status = 'checked_in'
  WHERE b.id = p_booking_id
    AND b.guest_id = (SELECT auth.uid())
    AND b.check_in <= current_date
    AND b.check_out > current_date
    AND b.status = 'confirmed';

  GET DIAGNOSTICS changed_rows = ROW_COUNT;
  IF changed_rows = 1 THEN
    RETURN true;
  END IF;

  -- Repeated submissions are safe, but only for the same owner's active booking.
  RETURN EXISTS (
    SELECT 1
    FROM public.bookings AS b
    WHERE b.id = p_booking_id
      AND b.guest_id = (SELECT auth.uid())
      AND b.check_in <= current_date
      AND b.check_out > current_date
      AND b.status = 'checked_in'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_guest_check_in(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_guest_check_in(uuid) TO authenticated;
