-- Enable Row Level Security on all tables
ALTER TABLE cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Cars policies
CREATE POLICY "Users can view their own cars"
  ON cars FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own cars"
  ON cars FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own cars"
  ON cars FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own cars"
  ON cars FOR DELETE
  USING (auth.uid() = user_id);

-- Collections policies
CREATE POLICY "Users can view collections for their cars"
  ON collections FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = collections.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert collections for their cars"
  ON collections FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = collections.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can update collections for their cars"
  ON collections FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = collections.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete collections for their cars"
  ON collections FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = collections.car_id AND cars.user_id = auth.uid()
  ));

-- Maintenance items policies
CREATE POLICY "Users can view maintenance items for their cars"
  ON maintenance_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM collections 
    JOIN cars ON cars.id = collections.car_id 
    WHERE collections.id = maintenance_items.collection_id 
    AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert maintenance items for their cars"
  ON maintenance_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM collections 
    JOIN cars ON cars.id = collections.car_id 
    WHERE collections.id = maintenance_items.collection_id 
    AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can update maintenance items for their cars"
  ON maintenance_items FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM collections 
    JOIN cars ON cars.id = collections.car_id 
    WHERE collections.id = maintenance_items.collection_id 
    AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete maintenance items for their cars"
  ON maintenance_items FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM collections 
    JOIN cars ON cars.id = collections.car_id 
    WHERE collections.id = maintenance_items.collection_id 
    AND cars.user_id = auth.uid()
  ));

-- Maintenance records policies
CREATE POLICY "Users can view maintenance records for their cars"
  ON maintenance_records FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = maintenance_records.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert maintenance records for their cars"
  ON maintenance_records FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = maintenance_records.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can update maintenance records for their cars"
  ON maintenance_records FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = maintenance_records.car_id AND cars.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete maintenance records for their cars"
  ON maintenance_records FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM cars WHERE cars.id = maintenance_records.car_id AND cars.user_id = auth.uid()
  ));

-- User preferences policies
CREATE POLICY "Users can view their own preferences"
  ON user_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own preferences"
  ON user_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own preferences"
  ON user_preferences FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own preferences"
  ON user_preferences FOR DELETE
  USING (auth.uid() = user_id);
