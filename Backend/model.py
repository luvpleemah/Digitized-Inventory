class InventoryItem:
    def__init__(self, name, sku, current_stock, reorder_point):
     self.name = name
     self.sku = sku
     self.current_stock = current_stock
     self.reorder_point = reorder_point
    def needs_reorder(self):
       return self.current_stock <= self.reorder_point