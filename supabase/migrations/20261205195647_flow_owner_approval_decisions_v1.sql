drop policy if exists "Users create their Flow approval events" on public.flow_approval_events;
create policy "Users record their Flow approval decisions" on public.flow_approval_events for insert to authenticated with check (auth.uid()=user_id and decision in ('submitted','approved','rejected','revoked'));
