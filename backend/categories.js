// backend/categories.js

function renderCategoriesManager(categories, books) {
 const container = document.getElementById('tab-body');
 container.innerHTML = `
 <div class="panel-grid">
 <div class="panel-box">
 <h3>Add Book Category</h3>
 <form id="add-cat-form">
 <div class="field-group">
 <label>Category Name</label>
 <input type="text" id="cat-name" required placeholder="e.g. Sci-Fi, Romance, Biography">
 </div>
 <button type="submit" class="form-btn">Create Category</button>
 </form>
 </div>
 <div class="panel-box">
 <h3>Active Book Categories (Synced with Frontend)</h3>
 <p style="font-size:0.85rem; color:#bfa181; margin-bottom:12px;">
 Categories added or removed here immediately update the filter buttons in the Customer Frontend.
 </p>
 <div class="category-chips">
 ${categories.map(c => {
 const count = books.filter(b => b.category.includes(c)).length;
 return `
 <div class="cat-chip">
 <span>${c} (${count})</span>
 <button title="Remove Category" onclick="removeCategory('${c.replace(/'/g, "\\'")}')">&times;</button>
 </div>
 `;
 }).join('')}
 </div>
 </div>
 </div>
 `;
 
 document.getElementById('add-cat-form').addEventListener('submit', (e) => {
 e.preventDefault();
 const val = document.getElementById('cat-name').value.trim();
 if (!val) return;
 const list = getCategories();
 if (!list.some(c => c.toLowerCase() === val.toLowerCase())) {
 list.push(val);
 saveCategories(list);
 renderDevApp();
 } else {
 alert('Category already exists.');
 }
 });
}

window.removeCategory = function(catName) {
 const list = getCategories().filter(c => c !== catName);
 saveCategories(list);
 renderDevApp();
};